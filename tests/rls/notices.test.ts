// NT-N1 (migration 0304): who can read notices. Drafts, submitted and collected items are invisible to the public and to every other body; nobody writes directly.
// WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:rls). All data is invented and rolled back.
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createUser, scalar, tx } from "../db/fixtures";
import { withClient } from "../db/helpers";

const TABLES = ["notices", "notice_areas", "notice_files", "notice_sources", "gov_source_domains"];

async function world(c: Client) {
  const s = `rlsn-${Date.now().toString(36)}`;
  await actAsOwner(c);
  const adm = await createUser(c, "admin"), mod = await createUser(c, "moderator"), citizen = await createUser(c, "citizen");
  const ua = await createUser(c, "staff"), ub = await createUser(c, "staff"), va = await createUser(c, "staff"), pend = await createUser(c, "staff");
  await actAsOwner(c);
  const bodies: Record<string, string> = {};
  for (const k of ["a", "b"]) {
    await c.query("insert into gov_bodies (slug, kind, level, name_bn, name_en, status, verified_by, verified_at, source_url, source_checked_at) values ($1,'department','national','নাম',$2,'verified',$3,now(),'https://e.test','2026-12-01')", [`${s}-${k}`, `Body ${k}`, adm]);
    bodies[k] = await scalar<string>(c, "select id from gov_bodies where slug = $1", [`${s}-${k}`]);
  }
  for (const [u, b, role, st] of [[ua, bodies.a, "editor", "active"], [va, bodies.a, "viewer", "active"], [ub, bodies.b, "approver", "active"], [pend, bodies.a, "editor", "pending"]] as const) {
    await c.query(`insert into gov_members (user_id, gov_body_id, gov_role, status, verification_method, verification_note, verified_by, verified_at)
                   values ($1,$2,$3,$4, case when $4='active' then 'callback' end, case when $4='active' then 'called the official number' end, case when $4='active' then $5::uuid end, case when $4='active' then now() end)`, [u, b, role, st, adm]);
  }
  const ins = async (cols: string, vals: unknown[]) => (await c.query(`insert into notices (${cols}) values (${vals.map((_, i) => `$${i + 1}`).join(",")}) returning id, ref`, vals)).rows[0] as { id: string; ref: string };
  const draft = await ins("origin, status, issuer_body_id", ["office", "draft", bodies.a]);
  const collected = await ins("origin, status, source_url", ["collector", "collected", "https://notices.example.test/c1"]);
  for (const n of [draft, collected]) {
    await c.query("insert into notice_files (notice_id, kind, url) values ($1, 'link', 'https://notices.example.test/f.pdf')", [n.id]);
    await c.query("insert into notice_sources (notice_id, url, canonical_url, url_hash) values ($1, 'https://notices.example.test/s', 'https://notices.example.test/s', $2)", [n.id, `h-${n.id}`]);
  }
  return { adm, mod, citizen, ua, ub, va, pend, draft, collected, bodies };
}

const refs = async (c: Client) => {
  const r = await attempt(c, "select ref from notices");
  return r.ok ? r.rows.map((x) => x.ref as string) : null;
};

describe("notices: who sees what", () => {
  it("anonymous visitors cannot read any base table (the public reads views, which come with 0307)", () => withClient((c) => tx(c, async () => {
    await world(c);
    await actAsOwner(c); await c.query("set local role anon");
    for (const t of TABLES) expect(await attempt(c, `select * from ${t}`), t).toMatchObject({ ok: false });
  })));
  it("a signed-in citizen and a pending member see nothing", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    for (const u of [w.citizen, w.pend]) {
      await actAsOwner(c); await actAs(c, u);
      expect(await refs(c)).toEqual([]);
      for (const t of TABLES) { const r = await attempt(c, `select * from ${t}`); expect(r.ok && r.rowCount, t).toBe(0); }
    }
  })));
  it("a member sees their body's drafts (and files), not another body's, and never collected items", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    for (const u of [w.ua, w.va]) {
      await actAsOwner(c); await actAs(c, u);
      expect(await refs(c)).toEqual([w.draft.ref]);
      expect(await scalar(c, "select count(*)::int from notice_files")).toBe(1);
      expect(await scalar(c, "select count(*)::int from notice_sources")).toBe(1);
    }
    await actAsOwner(c); await actAs(c, w.ub);
    expect(await refs(c)).toEqual([]);
    expect(await scalar(c, "select count(*)::int from notice_files")).toBe(0);
  })));
  it("administrators and moderators see everything, including collected items", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    for (const u of [w.adm, w.mod]) {
      await actAsOwner(c); await actAs(c, u);
      expect((await refs(c))!.sort()).toEqual(expect.arrayContaining([w.draft.ref, w.collected.ref]));
      expect(await scalar<number>(c, "select count(*)::int from gov_source_domains")).toBeGreaterThanOrEqual(1);
    }
    await actAsOwner(c); await actAs(c, w.ua);
    expect(await scalar(c, "select count(*)::int from gov_source_domains")).toBe(0);
  })));
  it("nobody writes the tables directly, whatever the role", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    for (const u of [w.ua, w.adm, w.mod]) {
      await actAsOwner(c); await actAs(c, u);
      for (const sql of ["update notices set status = 'published'", "delete from notices", "insert into notices (origin) values ('office')", "update notice_files set title = 'x'",
        "delete from notice_areas", "delete from notice_sources", "insert into gov_source_domains (suffix, reason) values ('evil.test', 'a recorded reason here')"]) {
        expect(await attempt(c, sql), sql).toMatchObject({ ok: false });
      }
    }
  })));
  it("the internal helpers are not callable by clients", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.adm, "aal2");
    for (const sql of ["select notice_lock('NT-0000-0')", "select notice_url_hash('https://a.test')", "select notice_set_areas(gen_random_uuid(), 'national', '[]'::jsonb)",
      "select notice_set_ai_draft('NT-0000-0', null, '{}'::jsonb)"]) {
      expect(await attempt(c, sql), sql).toMatchObject({ ok: false, code: "42501" });
    }
  })));
});
