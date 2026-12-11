// NT-G2 (migration 0303): who can read the publisher tables. A member sees only their own row and their own body; invitations are for administrators.
// WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:rls).
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createUser, scalar, tx } from "../db/fixtures";
import { withClient } from "../db/helpers";

async function twoBodies(c: Client) {
  const s = `rls-${Date.now().toString(36)}`;
  const adm = await createUser(c, "admin");
  await actAsOwner(c);
  for (const k of ["a", "b"]) await c.query("insert into gov_bodies (slug, kind, level, name_bn, name_en, status, verified_by, verified_at, source_url, source_checked_at) values ($1,'department','national','নাম',$2,'verified',$3,now(),'https://e.test','2026-12-01')", [`${s}-${k}`, `Body ${k}`, adm]);
  const ids = { a: await scalar<string>(c, "select id from gov_bodies where slug=$1", [`${s}-a`]), b: await scalar<string>(c, "select id from gov_bodies where slug=$1", [`${s}-b`]) };
  const ua = await createUser(c, "staff"), ub = await createUser(c, "staff"), pend = await createUser(c, "staff");
  await actAsOwner(c);
  for (const [u, b, st] of [[ua, ids.a, "active"], [ub, ids.b, "active"], [pend, ids.a, "pending"]] as const) {
    await c.query(`insert into gov_members (user_id, gov_body_id, gov_role, status, verification_method, verification_note, verified_by, verified_at)
                   values ($1,$2,'editor',$3, case when $3='active' then 'callback' end, case when $3='active' then 'called the official number' end, case when $3='active' then $4::uuid end, case when $3='active' then now() end)`, [u, b, st, adm]);
  }
  await c.query("insert into gov_invitations (gov_body_id, email, gov_role, token_hash, invited_by) values ($1,'x@fisheries.example.test','editor',$2,$3)", [ids.a, `h-${s}`, adm]);
  return { ids, ua, ub, pend, adm };
}

describe("gov_members and gov_invitations", () => {
  it("anonymous visitors read nothing; a member reads only their own membership; an administrator reads all", () => withClient((c) => tx(c, async () => {
    const { ua, adm } = await twoBodies(c);
    await actAsOwner(c); await c.query("set local role anon");
    expect(await attempt(c, "select * from gov_members")).toMatchObject({ ok: false });
    expect(await attempt(c, "select * from gov_invitations")).toMatchObject({ ok: false });
    await actAsOwner(c); await actAs(c, ua);
    const mine = await attempt(c, "select user_id from gov_members");
    expect(mine.ok && mine.rows.map((r) => r.user_id)).toEqual([ua]);
    await actAsOwner(c); await actAs(c, adm);
    const all = await attempt(c, "select user_id from gov_members");
    expect(all.ok && all.rowCount >= 3).toBe(true);
  })));
  it("invitations are visible to administrators only (not to members of that body, not to moderators)", () => withClient((c) => tx(c, async () => {
    const { ua, adm } = await twoBodies(c); const mod = await createUser(c, "moderator");
    for (const u of [ua, mod]) { await actAsOwner(c); await actAs(c, u); const r = await attempt(c, "select * from gov_invitations"); expect(!r.ok || r.rowCount === 0).toBe(true); }
    await actAsOwner(c); await actAs(c, adm); const r = await attempt(c, "select * from gov_invitations"); expect(r.ok && r.rowCount > 0).toBe(true);
  })));
  it("nobody writes the tables directly, whatever the role", () => withClient((c) => tx(c, async () => {
    const { ua, adm } = await twoBodies(c);
    for (const u of [ua, adm]) {
      await actAsOwner(c); await actAs(c, u);
      for (const sql of ["update gov_members set gov_role = 'approver'", "delete from gov_members", "update gov_invitations set status = 'accepted'", "delete from gov_invitations",
        "insert into gov_members (user_id, gov_body_id, gov_role, status) select id, (select id from gov_bodies limit 1), 'viewer', 'pending' from profiles limit 1"]) {
        expect(await attempt(c, sql), sql).toMatchObject({ ok: false });
      }
    }
  })));
});

describe("a member sees only their own body", () => {
  it("gov_bodies: an active member reads their own body and no other (drafts and other bodies stay hidden); a pending member reads none", () => withClient((c) => tx(c, async () => {
    const { ids, ua, ub, pend } = await twoBodies(c);
    await actAsOwner(c); await c.query("insert into gov_bodies (slug, kind, level, name_bn, name_en) values ($1,'department','national','নাম','Draft elsewhere')", [`rls-d-${Date.now().toString(36)}`]);
    for (const [u, want] of [[ua, [ids.a]], [ub, [ids.b]], [pend, []]] as const) {
      await actAsOwner(c); await actAs(c, u);
      const r = await attempt(c, "select id from gov_bodies");
      expect(r.ok && r.rows.map((x) => x.id)).toEqual(want);
    }
  })));
  it("gov_scope() lists the caller's bodies only", () => withClient((c) => tx(c, async () => {
    const { ids, ua } = await twoBodies(c); await actAs(c, ua);
    expect((await c.query("select gov_scope() as b")).rows.map((r) => r.b)).toEqual([ids.a]);
  })));
  it("the office-holder and category tables stay private to administrators and moderators (no new access for members)", () => withClient((c) => tx(c, async () => {
    const { ua } = await twoBodies(c); await actAs(c, ua);
    for (const t of ["gov_office_holders", "category_gov_bodies"]) { const r = await attempt(c, `select * from ${t}`); expect(!r.ok || r.rowCount === 0, t).toBe(true); }
  })));
});

describe("gov_permissions is a public reference table (like office_permissions)", () => {
  it("anonymous visitors read it and cannot change it", () => withClient((c) => tx(c, async () => {
    await actAsOwner(c); await c.query("set local role anon");
    const r = await attempt(c, "select * from gov_permissions"); expect(r.ok && r.rowCount > 0).toBe(true);
    expect(await attempt(c, "update gov_permissions set needs_mfa = false")).toMatchObject({ ok: false });
    expect(await attempt(c, "insert into gov_permissions (gov_role, action) values ('viewer','publish')")).toMatchObject({ ok: false });
  })));
});
