// NT-G2, migration 0303. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { GOV_PERMISSIONS, GOV_ROLES, type GovAction, type GovRole } from "../../src/lib/auth";
import { actAs, actAsOwner, attempt, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

let n = 0;
const slug = () => `pub-${Date.now().toString(36)}-${n++}`;
const ACTIONS: GovAction[] = ["view", "draft", "submit", "return", "publish", "withdraw", "correct", "view_stats"];
const NOTE = "called back the number printed on the official website";

/** A verified body (made as the table owner: the two-person rule of NT-G1 is tested in gov.test.ts). */
async function body(c: Client, extra: { kind?: string; domains?: string[] } = {}) {
  const s = slug();
  await actAsOwner(c);
  const admin = await createUser(c, "admin");
  await c.query(
    `insert into gov_bodies (slug, kind, level, name_bn, name_en, official_domains, status, verified_by, verified_at, source_url, source_checked_at)
     values ($1,$2,'national','নাম','Body',$3,'verified',$4,now(),'https://e.test','2026-12-01')`, [s, extra.kind ?? "department", extra.domains ?? ["fisheries.example.test"], admin]);
  return { slug: s, id: await scalar<string>(c, "select id from gov_bodies where slug=$1", [s]) };
}
/** Inserts a member directly (as owner) so a test can start from any state. Active members get a plausible verification. */
async function member(c: Client, userId: string, bodyId: string, role: GovRole, status = "active") {
  await actAsOwner(c);
  const v = await createUser(c, "admin");
  await c.query(
    `insert into gov_members (user_id, gov_body_id, gov_role, status, verification_method, verification_note, verified_by, verified_at)
     values ($1,$2,$3,$4, case when $4='active' then 'callback' end, case when $4='active' then 'called the official number' end, case when $4='active' then $5::uuid end, case when $4='active' then now() end)`, [userId, bodyId, role, status, v]);
}
const invite = (c: Client, b: string, email: string, role = "editor", reason: string | null = null) => attempt(c, "select gov_invite($1,$2,$3,$4) as r", [b, email, role, reason]);
const accept = (c: Client, token: string) => attempt(c, "select gov_accept_invitation($1) as r", [token]);
const verify = (c: Client, id: string, method: string | null, note: string | null) => attempt(c, "select gov_member_verify($1,$2,$3) as r", [id, method, note]);
const setStatus = (c: Client, id: string, st: string, reason: string | null) => attempt(c, "select gov_member_set_status($1,$2,$3) as r", [id, st, reason]);
const can = async (c: Client, uid: string, b: string, a: string, aal: "aal1" | "aal2" = "aal2") => { await actAs(c, uid, aal); return scalar<boolean>(c, "select gov_can($1,$2)", [b, a]); };
const tok = (r: { ok: boolean; rows?: Record<string, unknown>[] }) => (r.rows![0].r as { token: string }).token;

describe("permission matrix (the table equals src/lib/auth.ts)", () => {
  it("gov_permissions has exactly the rows of GOV_PERMISSIONS", () => withClient(async (c) => {
    const { rows } = await c.query("select gov_role, action, needs_mfa from gov_permissions");
    const db = rows.map((r) => `${r.gov_role}:${r.action}:${r.needs_mfa}`).sort();
    const ts = GOV_ROLES.flatMap((r) => Object.entries(GOV_PERMISSIONS[r]).map(([a, v]) => `${r}:${a}:${v!.needsMfa}`)).sort();
    expect(db).toEqual(ts);
  }));
  it("the setting that asks for the second step is on by default", () => withClient(async (c) => {
    expect(await scalar<string>(c, "select value::text from app_settings where key='gov_publish_requires_mfa'")).toBe("true");
  }));
});

describe("gov_can() for every role and action", () => {
  it("agrees with the TypeScript matrix with an aal2 session, and denies every other body", () => withClient((c) => tx(c, async () => {
    const A = await body(c), B = await body(c);
    for (const role of GOV_ROLES) {
      await actAsOwner(c); // a user can only be made by the table owner
      const uid = await createUser(c, "staff");
      await member(c, uid, A.id, role);
      for (const action of ACTIONS) {
        expect(await can(c, uid, A.id, action), `${role} ${action}`).toBe(!!GOV_PERMISSIONS[role][action]);
        expect(await can(c, uid, B.id, action), `${role} ${action} other body`).toBe(false);
      }
    }
  })));
  it("publish, withdraw and correct need an aal2 session; the rest does not, whatever enforce_mfa says", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const uid = await createUser(c, "staff"); await member(c, uid, A.id, "approver");
    await actAsOwner(c); await c.query("update app_settings set value='false' where key='enforce_mfa'");
    for (const a of ["publish", "withdraw", "correct"]) {
      expect(await can(c, uid, A.id, a, "aal1")).toBe(false);
      expect(await scalar<string>(c, "select gov_can_explain($1,$2)", [A.id, a])).toBe("mfa_required");
      expect(await can(c, uid, A.id, a, "aal2")).toBe(true);
    }
    for (const a of ["view", "draft", "submit", "return", "view_stats"]) expect(await can(c, uid, A.id, a, "aal1")).toBe(true);
    expect(await scalar<string>(c, "select gov_can_explain($1,'publish')", [(await body(c)).id])).toBe("no_permission");
  })));
  it("the second-step rule follows the setting", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const uid = await createUser(c, "staff"); await member(c, uid, A.id, "approver");
    await actAsOwner(c); await c.query("update app_settings set value='false' where key='gov_publish_requires_mfa'");
    expect(await can(c, uid, A.id, "publish", "aal1")).toBe(true);
    await actAsOwner(c); await c.query("update app_settings set value='true' where key='gov_publish_requires_mfa'");
    expect(await can(c, uid, A.id, "publish", "aal1")).toBe(false);
  })));
  it("gives nothing to pending, suspended and removed members, to a citizen account, to a suspended account or to a body that is not verified", () => withClient((c) => tx(c, async () => {
    const A = await body(c);
    for (const st of ["pending", "suspended", "removed"]) {
      await actAsOwner(c);
      const uid = await createUser(c, "staff"); await member(c, uid, A.id, "approver", st);
      expect(await can(c, uid, A.id, "view"), st).toBe(false);
    }
    await actAsOwner(c); const cit = await createUser(c, "staff"); await member(c, cit, A.id, "approver");
    await actAsOwner(c); await c.query("update profiles set role='citizen' where id=$1", [cit]);
    expect(await can(c, cit, A.id, "view")).toBe(false);
    await actAsOwner(c); const sus = await createUser(c, "staff"); await member(c, sus, A.id, "approver");
    await actAsOwner(c); await c.query("update profiles set account_status='suspended' where id=$1", [sus]);
    expect(await can(c, sus, A.id, "view")).toBe(false);
    await actAsOwner(c); const ok = await createUser(c, "staff"); await member(c, ok, A.id, "approver");
    expect(await can(c, ok, A.id, "view")).toBe(true);
    await actAsOwner(c); await c.query("update gov_bodies set status='inactive', verified_by=null, verified_at=null where id=$1", [A.id]);
    expect(await can(c, ok, A.id, "view")).toBe(false);
  })));
  it("an administrator may view and see statistics, never draft or publish as a body", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const adm = await createUser(c, "admin");
    for (const a of ACTIONS) expect(await can(c, adm, A.id, a), a).toBe(a === "view" || a === "view_stats");
  })));
  it("a ministry account does not speak for its departments (no inheritance)", () => withClient((c) => tx(c, async () => {
    const parent = await body(c, { kind: "ministry" }); const child = await body(c);
    await actAsOwner(c); await c.query("update gov_bodies set parent_id=$1 where id=$2", [parent.id, child.id]);
    const uid = await createUser(c, "staff"); await member(c, uid, parent.id, "approver");
    expect(await can(c, uid, parent.id, "draft")).toBe(true);
    expect(await can(c, uid, child.id, "draft")).toBe(false);
  })));
});

describe("mfa_required() (redefined in 0303)", () => {
  it("is true for an active publisher, admins and moderators; false for plain staff and for pending publishers", () => withClient((c) => tx(c, async () => {
    const A = await body(c);
    const pub = await createUser(c, "staff"); await member(c, pub, A.id, "viewer");
    const pend = await createUser(c, "staff"); await member(c, pend, A.id, "viewer", "pending");
    const plain = await createUser(c, "staff"); const adm = await createUser(c, "admin"); const mod = await createUser(c, "moderator");
    const req = async (u: string) => { await actAs(c, u); return scalar<boolean>(c, "select mfa_required()"); };
    expect(await req(pub)).toBe(true); expect(await req(adm)).toBe(true); expect(await req(mod)).toBe(true);
    expect(await req(plain)).toBe(false); expect(await req(pend)).toBe(false);
  })));
  it("with enforce_mfa on, mfa_ok() is false for a publisher at aal1 and true at aal2", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const uid = await createUser(c, "staff"); await member(c, uid, A.id, "viewer");
    await actAsOwner(c); await c.query("update app_settings set value='true' where key='enforce_mfa'");
    await actAs(c, uid, "aal1"); expect(await scalar<boolean>(c, "select mfa_ok()")).toBe(false);
    await actAs(c, uid, "aal2"); expect(await scalar<boolean>(c, "select mfa_ok()")).toBe(true);
  })));
});

describe("invitations", () => {
  it("only an administrator invites; the body must be verified; the role and the address are checked", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const adm = await createUser(c, "admin"), staff = await createUser(c, "staff"), cit = await createUser(c, "citizen");
    for (const u of [staff, cit]) { await actAs(c, u); expect(await invite(c, A.slug, "a@fisheries.example.test")).toMatchObject({ ok: false, code: "42501" }); }
    await actAs(c, adm);
    expect(await invite(c, A.slug, "a@fisheries.example.test", "owner")).toMatchObject({ ok: false, code: "JK002" });
    expect(await invite(c, A.slug, "not-an-address")).toMatchObject({ ok: false, code: "JK002" });
    expect(await invite(c, "no-such-body", "a@fisheries.example.test")).toMatchObject({ ok: false, code: "JK404" });
    await actAsOwner(c); await c.query("update gov_bodies set status='inactive', verified_by=null, verified_at=null where id=$1", [A.id]);
    await actAs(c, adm); expect(await invite(c, A.slug, "a@fisheries.example.test")).toMatchObject({ ok: false, code: "JK003" });
  })));
  it("the address must be on an official domain (a subdomain counts), or the administrator records a reason of at least 10 characters", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const adm = await createUser(c, "admin"); await actAs(c, adm);
    expect((await invite(c, A.slug, "a@fisheries.example.test")).ok).toBe(true);
    expect((await invite(c, A.slug, "b@mail.fisheries.example.test")).ok).toBe(true);
    expect(await invite(c, A.slug, "c@notfisheries.example.test")).toMatchObject({ ok: false, code: "JK002" });
    expect(await invite(c, A.slug, "c@gmail.example.test", "editor", "short")).toMatchObject({ ok: false, code: "JK002" });
    expect((await invite(c, A.slug, "c@gmail.example.test", "editor", "the desk officer has no office address yet")).ok).toBe(true);
    expect(await scalar<string>(c, "select email_exception_reason from gov_invitations where lower(email)='c@gmail.example.test'")).toContain("desk officer");
  })));
  it("a second pending invitation for the same address and body is refused; a revoked one can be replaced", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const adm = await createUser(c, "admin"); await actAs(c, adm);
    expect((await invite(c, A.slug, "d@fisheries.example.test")).ok).toBe(true);
    expect(await invite(c, A.slug, "D@fisheries.example.test")).toMatchObject({ ok: false, code: "JK003" });
    const id = await scalar<string>(c, "select id from gov_invitations where lower(email)='d@fisheries.example.test'");
    expect((await attempt(c, "select gov_invitation_revoke($1)", [id])).ok).toBe(true);
    expect((await invite(c, A.slug, "d@fisheries.example.test")).ok).toBe(true);
  })));
  it("only the hash of the token is stored", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const adm = await createUser(c, "admin"); await actAs(c, adm);
    const t = tok(await invite(c, A.slug, "e@fisheries.example.test"));
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from gov_invitations where token_hash = $1", [t])).toBe(0);
    expect(await scalar<number>(c, "select count(*)::int from gov_invitations where token_hash = encode(extensions.digest($1,'sha256'),'hex')", [t])).toBe(1);
  })));
});

describe("accepting an invitation", () => {
  async function invited(c: Client, extra: { kind?: string; role?: string } = {}) {
    const A = await body(c, { kind: extra.kind });
    const adm = await createUser(c, "admin"); const user = await createUser(c, "citizen");
    const email = `${slug()}@fisheries.example.test`;
    await actAsOwner(c); await c.query("update auth.users set email = $2, email_confirmed_at = now() where id = $1", [user, email]);
    await actAs(c, adm); const t = tok(await invite(c, A.slug, email, extra.role ?? "approver"));
    return { A, adm, user, token: t, email };
  }
  it("makes a PENDING member who can do nothing yet; the token works once", () => withClient((c) => tx(c, async () => {
    const { A, user, token } = await invited(c);
    await actAs(c, user);
    const r = await accept(c, token);
    expect(r.ok).toBe(true);
    expect((r.ok && r.rows[0].r) as Record<string, unknown>).toMatchObject({ status: "pending", needs_staff_role: true });
    expect(await can(c, user, A.id, "view")).toBe(false);
    await actAs(c, user); expect(await accept(c, token)).toMatchObject({ ok: false, code: "JK404" });
  })));
  it("refuses a different signed-in account, an unconfirmed address, a signed-out visitor, an expired token", () => withClient((c) => tx(c, async () => {
    const { user, token, email } = await invited(c);
    await actAsOwner(c); const other = await createUser(c, "citizen"); await c.query("update auth.users set email_confirmed_at = now() where id = $1", [other]);
    await actAs(c, other); expect(await accept(c, token)).toMatchObject({ ok: false, code: "42501" });
    await actAs(c, null); expect(await accept(c, token)).toMatchObject({ ok: false });
    await actAsOwner(c); await c.query("update auth.users set email_confirmed_at = null where id=$1", [user]);
    await actAs(c, user); expect(await accept(c, token)).toMatchObject({ ok: false, code: "42501" });
    await actAsOwner(c); await c.query("update auth.users set email_confirmed_at = now() where id=$1", [user]);
    await c.query("update gov_invitations set expires_at = now() - interval '1 minute' where lower(email) = lower($1)", [email]);
    await actAs(c, user); expect(await accept(c, token)).toMatchObject({ ok: false, code: "JK404" });
  })));
  it("an account that already belongs to the body cannot accept a second invitation", () => withClient((c) => tx(c, async () => {
    const { A, adm, user, token, email } = await invited(c);
    await actAs(c, user); expect((await accept(c, token)).ok).toBe(true);
    await actAs(c, adm); const again = tok(await invite(c, A.slug, email));
    await actAs(c, user); expect(await accept(c, again)).toMatchObject({ ok: false, code: "JK003" });
  })));
  it("a ministry or a division is marked as needing a countersign; a department is not", () => withClient((c) => tx(c, async () => {
    for (const [kind, want] of [["ministry", true], ["division", true], ["department", false]] as const) {
      const { user, token } = await invited(c, { kind }); await actAs(c, user);
      const r = await accept(c, token);
      expect((r.ok && (r.rows[0].r as { needs_countersign: boolean }).needs_countersign), kind).toBe(want);
    }
  })));
});

describe("verification by a different administrator", () => {
  async function pending(c: Client, kind = "department") {
    const A = await body(c, { kind });
    const inviter = await createUser(c, "admin"); const user = await createUser(c, "staff");
    await actAsOwner(c);
    await c.query("insert into gov_members (user_id, gov_body_id, gov_role, status, invited_by, needs_countersign) values ($1,$2,'approver','pending',$3,$4)", [user, A.id, inviter, kind === "ministry"]);
    return { A, inviter, user, id: await scalar<string>(c, "select id from gov_members where user_id=$1", [user]) };
  }
  it("the inviter, the member (even as an administrator) and non-administrators are refused", () => withClient((c) => tx(c, async () => {
    const { inviter, user, id } = await pending(c);
    await actAs(c, inviter); expect(await verify(c, id, "callback", NOTE)).toMatchObject({ ok: false, code: "JK003" });
    await actAsOwner(c); await c.query("update profiles set role='admin' where id=$1", [user]);
    await actAs(c, user); expect(await verify(c, id, "callback", NOTE)).toMatchObject({ ok: false, code: "JK003" });
    await actAsOwner(c); await c.query("update profiles set role='staff' where id=$1", [user]);
    const mod = await createUser(c, "moderator"); await actAs(c, mod); expect(await verify(c, id, "callback", NOTE)).toMatchObject({ ok: false, code: "42501" });
  })));
  it("the method and a note of at least 10 characters are recorded; the member becomes active and the audit log has the step", () => withClient((c) => tx(c, async () => {
    const { id, user, A } = await pending(c); const adm = await createUser(c, "admin"); await actAs(c, adm);
    expect(await verify(c, id, "callback", "short")).toMatchObject({ ok: false, code: "JK002" });
    expect(await verify(c, id, null, NOTE)).toMatchObject({ ok: false, code: "JK002" });
    expect(await verify(c, id, "telepathy", NOTE)).toMatchObject({ ok: false, code: "JK002" });
    expect((await verify(c, id, "official_letter", NOTE)).ok).toBe(true);
    await actAsOwner(c);
    expect((await c.query("select status, verification_method, verification_note, verified_by from gov_members where id=$1", [id])).rows[0]).toMatchObject({ status: "active", verification_method: "official_letter", verification_note: NOTE, verified_by: adm });
    expect(await can(c, user, A.id, "draft")).toBe(true);
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where action='gov_member.verify' and resource_id=$1", [id])).toBe(1);
  })));
  it("a citizen account cannot be verified: it must be an active staff account first (members must be staff)", () => withClient((c) => tx(c, async () => {
    const { id, user } = await pending(c); await actAsOwner(c); await c.query("update profiles set role='citizen' where id=$1", [user]);
    const adm = await createUser(c, "admin"); await actAs(c, adm);
    expect(await verify(c, id, "callback", NOTE)).toMatchObject({ ok: false, code: "JK003" });
  })));
  it("the table itself refuses an active citizen member (trigger), the same person as verifier (check) and an active member without a check", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const cit = await createUser(c, "citizen"); const adm = await createUser(c, "admin"); await actAsOwner(c);
    expect(await attempt(c, "insert into gov_members (user_id, gov_body_id, gov_role, status, verification_method, verification_note, verified_by, verified_at) values ($1,$2,'viewer','active','callback','called the official number',$3,now())", [cit, A.id, adm])).toMatchObject({ ok: false, code: "23514" });
    const st = await createUser(c, "staff");
    expect(await attempt(c, "insert into gov_members (user_id, gov_body_id, gov_role, status, verification_method, verification_note, verified_by, verified_at) values ($1,$2,'viewer','active','callback','called the official number',$1,now())", [st, A.id])).toMatchObject({ ok: false, code: "23514" });
    expect(await attempt(c, "insert into gov_members (user_id, gov_body_id, gov_role, status) values ($1,$2,'viewer','active')", [st, A.id])).toMatchObject({ ok: false, code: "23514" });
  })));
  it("a ministry member needs a second signature by someone other than the first signer", () => withClient((c) => tx(c, async () => {
    const { id, user, A } = await pending(c, "ministry"); const a2 = await createUser(c, "admin"), a3 = await createUser(c, "admin");
    await actAs(c, a2); const first = await verify(c, id, "official_letter", NOTE); expect(first.ok).toBe(true);
    expect((first.ok && first.rows[0].r) as Record<string, unknown>).toMatchObject({ status: "pending", needs_countersign: true });
    expect(await can(c, user, A.id, "draft")).toBe(false);
    await actAs(c, a2); expect(await verify(c, id, null, NOTE)).toMatchObject({ ok: false, code: "JK003" });
    await actAs(c, a3); const second = await verify(c, id, null, "second reading of the official letter");
    expect(second.ok).toBe(true);
    expect(await can(c, user, A.id, "draft")).toBe(true);
    await actAsOwner(c);
    expect(await scalar<string>(c, "select countersign_note from gov_members where id=$1", [id])).toContain("second reading");
  })));
});

describe("suspend, reinstate, remove", () => {
  it("needs a reason; a different administrator reinstates; a removed member is invited again", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const user = await createUser(c, "staff"); await member(c, user, A.id, "editor");
    const id = await scalar<string>(c, "select id from gov_members where user_id=$1", [user]);
    const a1 = await createUser(c, "admin"), a2 = await createUser(c, "admin");
    await actAs(c, a1);
    expect(await setStatus(c, id, "suspended", null)).toMatchObject({ ok: false, code: "JK002" });
    expect((await setStatus(c, id, "suspended", "left the post")).ok).toBe(true);
    expect(await can(c, user, A.id, "view")).toBe(false);
    await actAs(c, a1); expect(await setStatus(c, id, "active", "back in post")).toMatchObject({ ok: false, code: "JK003" });
    await actAs(c, a2); expect((await setStatus(c, id, "active", "back in post, letter seen")).ok).toBe(true);
    expect(await can(c, user, A.id, "view")).toBe(true);
    await actAs(c, a1); expect((await setStatus(c, id, "removed", "moved to another ministry")).ok).toBe(true);
    expect(await setStatus(c, id, "active", "mistake")).toMatchObject({ ok: false, code: "JK001" });
  })));
  it("a pending member cannot be reinstated (verification is the way in); only administrators change a status", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const user = await createUser(c, "staff"); await member(c, user, A.id, "editor", "pending");
    const id = await scalar<string>(c, "select id from gov_members where user_id=$1", [user]);
    const adm = await createUser(c, "admin"); await actAs(c, adm);
    expect(await setStatus(c, id, "active", "skip the check")).toMatchObject({ ok: false, code: "JK001" });
    await actAs(c, user); expect(await setStatus(c, id, "removed", "let me out")).toMatchObject({ ok: false, code: "42501" });
  })));
});

describe("self-publish switch", () => {
  it("needs a reason and a different administrator than the creator of the entry; every change is audited", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const creator = await createUser(c, "admin"), other = await createUser(c, "admin");
    await actAsOwner(c); await c.query("update gov_bodies set created_by=$1 where id=$2", [creator, A.id]);
    const set = (v: boolean, r: string | null) => attempt(c, "select gov_body_set_self_publish($1,$2,$3) as r", [A.slug, v, r]);
    await actAs(c, creator); expect(await set(true, "trusted desk, two reviewers inside")).toMatchObject({ ok: false, code: "JK003" });
    await actAs(c, other);
    expect(await set(true, "short")).toMatchObject({ ok: false, code: "JK002" });
    expect((await set(true, "trusted desk, two reviewers inside")).ok).toBe(true);
    expect(await scalar<boolean>(c, "select self_publish from gov_bodies where id=$1", [A.id])).toBe(true);
    await actAs(c, creator); expect((await set(false, null)).ok).toBe(true);
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where action='gov_body.self_publish' and resource_id=$1", [A.slug])).toBe(2);
    const staff = await createUser(c, "staff"); await actAs(c, staff); expect(await set(true, "trusted desk, two reviewers inside")).toMatchObject({ ok: false, code: "42501" });
  })));
});

describe("what a member can read", () => {
  it("gov_my_memberships lists the caller's own memberships including pending ones; gov_team never shows notes or emails", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const u1 = await createUser(c, "staff"), u2 = await createUser(c, "staff"), u3 = await createUser(c, "staff");
    await member(c, u1, A.id, "approver"); await member(c, u2, A.id, "editor"); await member(c, u3, A.id, "viewer", "pending");
    await actAs(c, u3);
    const mine = await scalar<{ status: string }[]>(c, "select gov_my_memberships()");
    expect(mine).toHaveLength(1); expect(mine[0].status).toBe("pending");
    await actAs(c, u1);
    const team = (await c.query("select * from gov_team($1)", [A.id])).rows;
    expect(team.map((t) => t.gov_role).sort()).toEqual(["approver", "editor"]);
    expect(Object.keys(team[0]).sort()).toEqual(["display_name", "gov_role", "member_id", "status"]);
    await actAs(c, u3); expect((await c.query("select * from gov_team($1)", [A.id])).rows).toEqual([]);
  })));
  it("an administrator sees the members and pending invitations with the short form of the verification only", () => withClient((c) => tx(c, async () => {
    const A = await body(c); const u = await createUser(c, "staff"); await member(c, u, A.id, "editor");
    const adm = await createUser(c, "admin"); await actAs(c, adm);
    const r = await scalar<{ members: Record<string, unknown>[]; invitations: unknown[] }>(c, "select gov_admin_members($1)", [A.slug]);
    expect(r.members).toHaveLength(1);
    expect(r.members[0]).toMatchObject({ gov_role: "editor", status: "active", verification_method: "callback" });
    expect(r.members[0]).not.toHaveProperty("verification_note");
    await actAs(c, u); expect(await attempt(c, "select gov_admin_members($1)", [A.slug])).toMatchObject({ ok: false, code: "42501" });
  })));
});
