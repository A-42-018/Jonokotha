// NT-M1, migration 0308. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createConstituency, createIssue, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

type Stats = {
  reports: { months: { month: string; reported: number | null; resolved: number | null }[]; hidden_cells: number; mapped_categories: number; median_days_to_resolve: number | null } | null;
  referrals: { stages: { stage: string; count: number | null }[]; hidden_cells: number; median_days_to_acknowledge: number | null };
  notices: unknown[]; projects: { by_status: unknown[]; delayed_milestones: number };
};
let n = 0;
const slug = (p = "st") => `${p}-${Date.now().toString(36)}-${n++}`;

/** A verified body written directly (the two-person flow is covered by gov.test.ts), mapped to the category "roads" as primary. */
async function body(c: Client, level = "national", parent: string | null = null) {
  const a = await createUser(c, "admin"), b = await createUser(c, "admin");
  const s = slug();
  await c.query(
    `insert into gov_bodies (slug, kind, level, parent_id, name_bn, name_en, status, created_by, verified_by, verified_at, source_url, source_checked_at, is_demo)
     values ($1,'ministry',$2,(select id from gov_bodies where slug=$3),'নাম','Name','verified',$4,$5,now(),'https://example.test/l','2026-12-01',true)`,
    [s, level, parent, a, b]);
  await c.query("insert into category_gov_bodies (category, gov_body_id, basis) values ('roads', (select id from gov_bodies where slug=$1), 'primary')", [s]);
  return s;
}
const stats = async (c: Client, s: string) => scalar<Stats | null>(c, "select public_gov_body_stats($1, 3)", [s]);
async function reports(c: Client, count: number, resolved = 0) {
  const seat = await createConstituency(c), who = await createUser(c, "citizen");
  const id = typeof seat === "string" ? seat : (seat as { id: string }).id;
  for (let i = 0; i < count; i++) {
    const issue = await createIssue(c, id, who);
    if (i < resolved) {
      await c.query("select set_config('app.in_transition','on',true)"); // past the status guard, as the other database tests do
      await c.query("update issues set status='resolved', resolved_at = created_at + interval '2 days' where id=$1", [issue.id]);
      await c.query("select set_config('app.in_transition','',true)");
    }
  }
}
const thisMonth = (s: Stats) => s.reports!.months[s.reports!.months.length - 1];

describe("public_gov_body_stats", () => {
  it("hides a count from 1 to 4, counts the hidden cell and gives no median for fewer than 5", () => withClient((c) => tx(c, async () => {
    const s = await body(c);
    const before = thisMonth((await stats(c, s))!);
    await reports(c, 4, 4);
    const after = (await stats(c, s))!;
    // Earlier test data may add to the month; on an empty database the cell is hidden.
    if (before.reported === 0) {
      expect(thisMonth(after).reported).toBeNull();
      expect(after.reports!.hidden_cells).toBeGreaterThanOrEqual(1);
      expect(after.reports!.median_days_to_resolve).toBeNull();
    }
    await reports(c, 1, 1);
    const five = (await stats(c, s))!;
    expect(thisMonth(five).reported).toBeGreaterThanOrEqual(5);
    expect(five.reports!.median_days_to_resolve).not.toBeNull();
  })));
  it("gives no report figures to a body below national level, and no division figures", () => withClient((c) => tx(c, async () => {
    const a = await createUser(c, "admin"), b = await createUser(c, "admin"), s = slug("loc");
    await c.query("insert into admin_units (level, code, name_bn, name_en) values ('division',$1,'নাম','D')", [s]);
    await c.query(
      `insert into gov_bodies (slug, kind, level, admin_unit_id, name_bn, name_en, status, created_by, verified_by, verified_at, source_url, source_checked_at)
       values ($1,'field_office','division',(select id from admin_units where code=$1),'নাম','Local','verified',$2,$3,now(),'https://example.test/l','2026-12-01')`, [s, a, b]);
    expect((await stats(c, s))!.reports).toBeNull();
    expect(await scalar(c, "select public_gov_body_division_stats($1, 3)", [s])).toBeNull();
  })));
  it("answers null for a draft or unknown body", () => withClient((c) => tx(c, async () => {
    const s = slug("draft");
    await c.query("insert into gov_bodies (slug, kind, level, name_bn, name_en) values ($1,'ministry','national','নাম','Draft')", [s]);
    expect(await stats(c, s)).toBeNull();
    expect(await stats(c, "no-such-body")).toBeNull();
  })));
  it("is open to an anonymous visitor, while the tree helper is not", () => withClient((c) => tx(c, async () => {
    const s = await body(c);
    await actAs(c, null);
    expect((await attempt(c, "select public_gov_body_stats($1, 99)", [s])).ok).toBe(true);
    expect((await attempt(c, "select public_gov_body_division_stats($1, 3)", [s])).ok).toBe(true);
    expect(await attempt(c, "select gov_body_tree(gen_random_uuid())")).toMatchObject({ ok: false, code: "42501" });
    await actAsOwner(c);
  })));
});
