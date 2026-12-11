// NT-G1 (migration 0302): who can read the government-structure tables and views, and that no session can write them directly.
// Needs a local database (npm run test:rls).
import { describe, expect, it } from "vitest";
import { actAs, actAsOwner, attempt, createUser, tx } from "../db/fixtures";
import { withClient } from "../db/helpers";

const TABLES = ["gov_bodies", "gov_office_holders", "category_gov_bodies"] as const;
const VIEWS = ["public_gov_bodies", "public_gov_office_holders"] as const;

async function seed(c: import("pg").Client) {
  const s = `rls-${Date.now().toString(36)}`;
  const checker = await createUser(c, "admin"); // a verified record needs a checker; a fresh database has no profile to borrow
  await c.query("insert into gov_bodies (slug, kind, level, name_bn, name_en, status, verified_by, verified_at, source_url, source_checked_at, created_by) values ($1,'ministry','national','নাম','Verified','verified',$2,now(),'https://e.test','2026-12-01',null)", [`${s}-v`, checker]);
  await c.query("insert into gov_bodies (slug, kind, level, name_bn, name_en) values ($1,'ministry','national','নাম','Draft')", [`${s}-d`]);
  await c.query("insert into gov_office_holders (gov_body_id, name_bn, name_en, title, term_start, source_url, source_checked_at) values ((select id from gov_bodies where slug=$1),'নাম','Draft Holder','minister','2026-01-01','https://e.test/p','2026-12-01')", [`${s}-v`]);
  await c.query("insert into category_gov_bodies (category, gov_body_id, basis) values ('roads',(select id from gov_bodies where slug=$1),'primary')", [`${s}-v`]);
  return s;
}

describe("gov tables are private to administrators and moderators", () => {
  for (const t of TABLES) {
    it(`${t}: anonymous and citizens and staff read nothing; administrators and moderators read rows`, () => withClient((c) => tx(c, async () => {
      await seed(c);
      const cit = await createUser(c, "citizen"), staff = await createUser(c, "staff"), mod = await createUser(c, "moderator"), adm = await createUser(c, "admin");
      await actAsOwner(c); await c.query("set local role anon");
      expect(await attempt(c, `select * from ${t}`)).toMatchObject({ ok: false });
      for (const u of [cit, staff]) { await actAsOwner(c); await actAs(c, u); expect((await attempt(c, `select * from ${t}`)) as { ok: boolean; rowCount?: number }).toSatisfy((r: { ok: boolean; rowCount?: number }) => !r.ok || r.rowCount === 0); }
      for (const u of [mod, adm]) { await actAsOwner(c); await actAs(c, u); const r = await attempt(c, `select * from ${t}`); expect(r.ok && r.rowCount > 0).toBe(true); }
    })));
    it(`${t}: nobody can write it directly (only the audited functions can)`, () => withClient((c) => tx(c, async () => {
      await seed(c);
      const adm = await createUser(c, "admin");
      await actAs(c, adm);
      expect(await attempt(c, `delete from ${t}`)).toMatchObject({ ok: false });
      expect(await attempt(c, t === "gov_bodies" ? "update gov_bodies set name_en = 'x'" : t === "gov_office_holders" ? "update gov_office_holders set name_en = 'x'" : "update category_gov_bodies set basis = 'oversight'")).toMatchObject({ ok: false });
      expect(await attempt(c, t === "gov_bodies" ? "insert into gov_bodies (slug, kind, level, name_bn, name_en) values ('x-direct','ministry','national','নাম','X')" : t === "gov_office_holders" ? "insert into gov_office_holders (gov_body_id, name_bn, name_en, title, term_start, source_url, source_checked_at) select id,'নাম','X','minister','2026-01-01','https://e.test','2026-12-01' from gov_bodies limit 1" : "insert into category_gov_bodies (category, gov_body_id, basis) select 'roads', id, 'primary' from gov_bodies limit 1")).toMatchObject({ ok: false });
    })));
  }
});

describe("the public views show only what a second person has checked", () => {
  it("anonymous sees the verified body and no draft; no holder of a draft record leaks", () => withClient((c) => tx(c, async () => {
    const s = await seed(c);
    await c.query("set local role anon");
    const bodies = (await c.query("select slug from public_gov_bodies where slug like $1", [`${s}%`])).rows.map((r) => r.slug);
    expect(bodies).toEqual([`${s}-v`]);
    expect((await c.query("select * from public_gov_office_holders where body_slug = $1", [`${s}-v`])).rowCount).toBe(0); // the holder is still a draft
  })));
  it("the views carry no creator, reviewer or note columns", () => withClient((c) => tx(c, async () => {
    const cols = async (v: string) => (await c.query("select column_name from information_schema.columns where table_schema='public' and table_name=$1", [v])).rows.map((r) => r.column_name as string);
    for (const v of VIEWS) expect((await cols(v)).filter((x) => /created_by|verified_by|reviewed_by|review_note|withdraw_reason|self_publish/.test(x))).toEqual([]);
  })));
  it("anonymous cannot write through the views", () => withClient((c) => tx(c, async () => {
    await c.query("set local role anon");
    for (const v of VIEWS) expect(await attempt(c, `delete from ${v}`)).toMatchObject({ ok: false });
  })));
  it("the gov functions are not callable by anonymous", () => withClient((c) => tx(c, async () => {
    await c.query("set local role anon");
    for (const f of ["select gov_body_upsert('{}'::jsonb)", "select gov_body_verify('x','verify')", "select office_holder_publish(gen_random_uuid())", "select link_agency_body('x','y')", "select set_category_body('roads','x')"]) {
      expect(await attempt(c, f)).toMatchObject({ ok: false });
    }
  })));
});
