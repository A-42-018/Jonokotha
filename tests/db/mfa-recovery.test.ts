import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

// WP 16 (a), migration 0110. Needs the local Supabase database (auth.mfa_factors, app_settings, audit_logs).
const H = (n: number) => String(n).padStart(64, "0").replace(/0/g, "a").slice(0, 63) + (n % 10); // 64 hex-looking characters
const hashes = (k: number) => Array.from({ length: k }, (_, i) => `${i.toString(16).padStart(2, "0")}${"b".repeat(62)}`);
const linkFactor = (c: Client, user: string) => c.query(
  "insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at) values (gen_random_uuid(), $1, $2, 'totp', 'verified', now(), now())", [user, `t-${Math.random().toString(36).slice(2)}`]);
/** Only the admins this test creates count: other active admins are set aside inside the rolled-back transaction. */
async function onlyOurAdmins(c: Client, ours: string[]) {
  await c.query("update profiles set account_status = 'suspended' where role = 'admin' and account_status = 'active' and id <> all($1::uuid[])", [ours]);
}
const enforced = (c: Client) => scalar<boolean>(c, "select app_setting_bool('enforce_mfa')");

describe("recovery codes (migration 0110)", () => {
  it("a new set needs a two-step session; only hashes are stored; a new set replaces the old", () => withClient((c) => tx(c, async () => {
    const u = await createUser(c, "admin");
    await actAs(c, u, "aal1");
    expect((await attempt(c, "select store_mfa_recovery_codes($1::text[])", [hashes(10)])).ok).toBe(false);
    await actAs(c, u, "aal2");
    expect((await attempt(c, "select store_mfa_recovery_codes($1::text[])", [hashes(10)])).ok).toBe(true);
    expect(await scalar<number>(c, "select mfa_recovery_remaining()")).toBe(10);
    await c.query("select store_mfa_recovery_codes($1::text[])", [hashes(8)]);
    expect(await scalar<number>(c, "select mfa_recovery_remaining()")).toBe(8);
    // Wrong shapes and counts are refused.
    expect((await attempt(c, "select store_mfa_recovery_codes($1::text[])", [["short"]])).ok).toBe(false);
    expect((await attempt(c, "select store_mfa_recovery_codes($1::text[])", [["not-hex".padEnd(64, "z"), ...hashes(7)]])).ok).toBe(false);
    // Nobody can read the table directly, not even its owner through the API role.
    expect((await attempt(c, "select * from mfa_recovery_codes")).ok).toBe(false);
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where action = 'mfa.recovery_codes.created' and resource_id = $1", [u])).toBe(2);
  })));

  it("a code works once, a wrong code does not, and a used code drops the rest of the set", () => withClient((c) => tx(c, async () => {
    const u = await createUser(c, "admin"), other = await createUser(c, "admin");
    await actAs(c, u, "aal2");
    const set = hashes(10);
    await c.query("select store_mfa_recovery_codes($1::text[])", [set]);
    await actAs(c, other, "aal1");
    expect(await scalar<boolean>(c, "select use_mfa_recovery_code($1)", [set[0]])).toBe(false); // someone else's code
    await actAs(c, u, "aal1"); // a lost phone: the person is signed in with a password only
    expect(await scalar<boolean>(c, "select use_mfa_recovery_code($1)", [H(1)])).toBe(false);
    expect(await scalar<boolean>(c, "select use_mfa_recovery_code($1)", [set[3]])).toBe(true);
    expect(await scalar<boolean>(c, "select use_mfa_recovery_code($1)", [set[3]])).toBe(false);
    expect(await scalar<number>(c, "select mfa_recovery_remaining()")).toBe(0);
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where action = 'mfa.recovery_code.used' and resource_id = $1", [u])).toBe(1);
  })));
});

describe("the two-step switch never strands the last administrator (migration 0110)", () => {
  it("is refused for a non-admin, without a two-step session, without recovery codes, and when no admin has an authenticator", () => withClient((c) => tx(c, async () => {
    const a = await createUser(c, "admin"), citizen = await createUser(c);
    await onlyOurAdmins(c, [a]);
    await actAs(c, citizen, "aal2");
    expect((await attempt(c, "select set_mfa_enforcement(true, 'reason here')")).ok).toBe(false);
    await actAs(c, a, "aal1");
    expect((await attempt(c, "select set_mfa_enforcement(true, 'reason here')")).ok).toBe(false); // no two-step session
    await actAs(c, a, "aal2");
    expect((await attempt(c, "select set_mfa_enforcement(true, 'reason here')")).ok).toBe(false); // recovery codes first
    await c.query("select store_mfa_recovery_codes($1::text[])", [hashes(10)]);
    expect((await attempt(c, "select set_mfa_enforcement(true, 'reason here')")).ok).toBe(false); // nobody has a linked authenticator
    expect((await attempt(c, "select set_mfa_enforcement(true, 'x')")).ok).toBe(false); // a reason is needed
    await actAsOwner(c);
    expect(await enforced(c)).toBe(false);
  })));

  it("turns on with codes, a two-step session and a linked authenticator, is audited, and the status shows the counts", () => withClient((c) => tx(c, async () => {
    const a = await createUser(c, "admin");
    await onlyOurAdmins(c, [a]);
    await linkFactor(c, a);
    await actAs(c, a, "aal2");
    await c.query("select store_mfa_recovery_codes($1::text[])", [hashes(10)]);
    expect((await attempt(c, "select set_mfa_enforcement(true, 'pilot is ready')")).ok).toBe(true);
    const st = (await c.query("select mfa_enforcement_status() s")).rows[0].s;
    expect(st).toMatchObject({ enforced: true, active_admins: 1, admins_with_authenticator: 1, my_recovery_codes: 10, my_session_two_step: true });
    await actAsOwner(c);
    expect(await enforced(c)).toBe(true);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where action = 'mfa.enforcement.set' and actor_id = $1", [a])).toBe(1);
  })));

  it("a password-only session of an admin is then refused by is_admin(), but can still reach the recovery path", () => withClient((c) => tx(c, async () => {
    const a = await createUser(c, "admin");
    await onlyOurAdmins(c, [a]);
    await linkFactor(c, a);
    await actAs(c, a, "aal2");
    await c.query("select store_mfa_recovery_codes($1::text[])", [hashes(10)]);
    await c.query("select set_mfa_enforcement(true, 'pilot is ready')");
    expect(await scalar<boolean>(c, "select is_admin()")).toBe(true);
    await actAs(c, a, "aal1");
    expect(await scalar<boolean>(c, "select is_admin()")).toBe(false);
    expect(await scalar<boolean>(c, "select use_mfa_recovery_code($1)", [hashes(10)[0]])).toBe(true);
  })));

  it("while it is on, the last administrator with an authenticator cannot be demoted or suspended; another one makes it allowed", () => withClient((c) => tx(c, async () => {
    const a = await createUser(c, "admin"), b = await createUser(c, "admin");
    await onlyOurAdmins(c, [a, b]);
    await linkFactor(c, a);
    await c.query("update app_settings set value = 'true' where key = 'enforce_mfa'");
    // b has no authenticator, so a is the only one who can sign in: a stays.
    expect((await attempt(c, "update profiles set role = 'citizen' where id = $1", [a])).ok).toBe(false);
    expect((await attempt(c, "update profiles set account_status = 'suspended' where id = $1", [a])).ok).toBe(false);
    // b is not usable, so demoting b is fine.
    expect((await attempt(c, "update profiles set role = 'citizen' where id = $1", [b])).ok).toBe(true);
    // With a second usable admin, a may go.
    await c.query("update profiles set role = 'admin' where id = $1", [b]);
    await linkFactor(c, b);
    expect((await attempt(c, "update profiles set role = 'citizen' where id = $1", [a])).ok).toBe(true);
    // And now b is the last one.
    expect((await attempt(c, "update profiles set role = 'citizen' where id = $1", [b])).ok).toBe(false);
  })));

  it("the guard is idle while enforcement is off", () => withClient((c) => tx(c, async () => {
    const a = await createUser(c, "admin");
    await onlyOurAdmins(c, [a]);
    await linkFactor(c, a);
    await c.query("update app_settings set value = 'false' where key = 'enforce_mfa'");
    expect((await attempt(c, "update profiles set role = 'citizen' where id = $1", [a])).ok).toBe(true);
  })));
});
