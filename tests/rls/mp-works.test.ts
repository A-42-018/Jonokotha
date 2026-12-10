// NT-W1 (migration 0306): who can read area events and the new project columns. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:rls).
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createUser, scalar, tx } from "../db/fixtures";
import { withClient } from "../db/helpers";

async function setup(c: Client) {
  const A = await createConstituency(c), B = await createConstituency(c);
  const mgrA = await createUser(c, "staff"), mgrB = await createUser(c, "staff"), officerA = await createUser(c, "staff"), cit = await createUser(c), adm = await createUser(c, "admin");
  await addMember(c, mgrA, A, "office_manager"); await addMember(c, mgrB, B, "office_manager"); await addMember(c, officerA, A, "case_officer");
  await actAsOwner(c);
  const mk = (id: string, title: string, status: string) =>
    c.query("insert into area_events (constituency_id, kind, title, starts_at, status, published_at, is_demo) values ($1,'meeting',$2, now() + interval '5 days', $3, case when $3 = 'published' then now() end, true)", [id, title, status]);
  await mk(A, "Draft in area A", "draft"); await mk(A, "Published in area A", "published"); await mk(B, "Draft in area B", "draft");
  return { A, B, mgrA, mgrB, officerA, cit, adm };
}

describe("area_events (table)", () => {
  it("a signed-out visitor and a citizen read nothing; a manager reads only their own area and a case officer none (their view covers assigned cases only); an administrator reads all", () => withClient((c) => tx(c, async () => {
    const { mgrA, mgrB, officerA, cit, adm, A, B } = await setup(c);
    await actAs(c, null); expect(await attempt(c, "select * from area_events")).toMatchObject({ ok: false });
    await actAsOwner(c); await actAs(c, cit);
    const r = await attempt(c, "select * from area_events"); expect(!r.ok || r.rowCount === 0).toBe(true);
    for (const [who, area, n] of [[mgrA, A, 2], [officerA, A, 0], [mgrB, B, 1]] as const) {
      await actAsOwner(c); await actAs(c, who);
      const rows = await attempt(c, "select constituency_id from area_events");
      expect(rows.ok && rows.rowCount, `${who}`).toBe(n);
      expect(rows.ok && rows.rows.every((x) => x.constituency_id === area)).toBe(true);
    }
    await actAsOwner(c); await actAs(c, adm);
    const all = await attempt(c, "select 1 from area_events"); expect(all.ok && all.rowCount >= 3).toBe(true);
  })));

  it("nobody writes the table directly, whatever the role", () => withClient((c) => tx(c, async () => {
    const { mgrA, adm, cit } = await setup(c);
    for (const who of [mgrA, adm, cit, null]) {
      await actAsOwner(c); await actAs(c, who);
      for (const sql of ["insert into area_events (constituency_id, kind, title, starts_at) select id, 'meeting', 'Direct insert', now() from constituencies limit 1", "update area_events set title = 'Changed title'", "delete from area_events"]) {
        expect(await attempt(c, sql), `${who} ${sql}`).toMatchObject({ ok: false });
      }
    }
  })));
});

describe("public_area_events (view)", () => {
  it("anonymous visitors read published events only, in every area", () => withClient((c) => tx(c, async () => {
    const { A, B } = await setup(c);
    await actAs(c, null);
    const { rows } = await c.query("select constituency_key, status from public_area_events where constituency_key in (select key from constituencies where id in ($1,$2))", [A, B]);
    expect(rows).toHaveLength(1); expect(rows[0].status).toBe("published");
  })));
  it("an anonymous visitor cannot write through the view", () => withClient((c) => tx(c, async () => {
    await setup(c); await actAs(c, null);
    for (const sql of ["delete from public_area_events", "update public_area_events set title = 'x'"]) expect(await attempt(c, sql), sql).toMatchObject({ ok: false });
  })));
});

describe("projects: the new columns", () => {
  it("anonymous visitors still cannot read the projects table; the public view carries the links and never the stored precise place", () => withClient((c) => tx(c, async () => {
    const { A } = await setup(c); await actAsOwner(c);
    await c.query("insert into projects (constituency_id, title, status, is_demo, lat, lng, location_text) values ($1,'Market road repair','in_progress', true, 23.72345, 90.41234, 'By the market')", [A]);
    await actAs(c, null);
    expect(await attempt(c, "select lat from projects")).toMatchObject({ ok: false });
    const r = await c.query("select lat::text a, lng::text b, location_text from public_projects where constituency_key = (select key from constituencies where id = $1)", [A]);
    expect(r.rows[0]).toMatchObject({ a: "23.72", b: "90.41", location_text: "By the market" });
    expect(await scalar<number>(c, "select count(*)::int from information_schema.columns where table_name = 'public_projects' and column_name in ('created_by','import_record_id','implementing_body_id','agency_id')")).toBe(0);
  })));
});
