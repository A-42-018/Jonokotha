// NT-C2, migration 0310. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
// All bodies, links and titles here are invented test data, created inside a transaction that is rolled back.
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

let n = 0;
const uniq = (p: string) => `${p}-${Date.now().toString(36)}-${n++}`;
const HOST = "https://drafts.example.test";

async function asService(c: Client) {
  await actAsOwner(c);
  await c.query("set local role service_role");
  await c.query("select set_config('request.jwt.claims', '{\"role\":\"service_role\"}', true)");
}

/** Two collected items from one invented source, and the draft switch and cap as asked. */
async function world(c: Client, o: { on?: boolean; cap?: number } = {}) {
  await actAsOwner(c);
  const admin = await createUser(c, "admin");
  const slug = uniq("body"), key = uniq("src");
  await c.query("insert into gov_source_domains (suffix, reason) values ('example.test', 'invented test domain for this transaction') on conflict (suffix) do nothing");
  await c.query(`insert into gov_bodies (slug, kind, level, name_bn, name_en, status, verified_by, verified_at, source_url, source_checked_at)
                 values ($1,'department','national','পরীক্ষা বিভাগ','Test department','verified',$2,now(),'https://e.test','2026-12-01')`, [slug, admin]);
  await actAs(c, admin, "aal2");
  await c.query("select register_ingestion_source($1,'Sample source','gov_notices',$2,'invented licence','rss',$3)", [key, `${HOST}/feed`, slug]);
  await c.query("select review_ingestion_licence($1, true, current_date, true)", [key]);
  await actAsOwner(c);
  await c.query("update feature_flags set enabled = true where key = 'notice_collector'");
  await c.query("update feature_flags set enabled = $1 where key = 'notice_ai_drafts'", [o.on ?? true]);
  // earlier test data must not use up today's cap or be claimed first
  await c.query("update notices set ai_tried_at = null where ai_tried_at is not null");
  await c.query("update app_settings set value = to_jsonb($1::int) where key = 'notice_ai_daily_cap'", [o.cap ?? 20]);
  const sourceId = await scalar<string>(c, "select id from ingestion_sources where key = $1", [key]);
  await asService(c);
  const run = await scalar<string>(c, "select ingest_begin_run($1)", [sourceId]);
  const items = ["a", "b"].map((x) => ({ url: `${HOST}/n/${uniq(x)}`, title: `Invented notice ${uniq(x)}` }));
  const staged = await scalar<{ refs: string[] }>(c, "select notice_stage_collected($1, $2::jsonb)", [run, JSON.stringify(items)]);
  return { admin, refs: staged.refs };
}
const claim = async (c: Client, limit: number) => (await c.query("select notice_ai_claim($1) as ref", [limit])).rows.map((r) => r.ref as string);

describe("notice_ai_claim", () => {
  it("is the service role's alone", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.admin, "aal2");
    expect(await attempt(c, "select notice_ai_claim(1)")).toMatchObject({ ok: false, code: "42501" });
  })));
  it("gives nothing while the switch is off", () => withClient((c) => tx(c, async () => {
    await world(c, { on: false });
    expect(await claim(c, 5)).toEqual([]);
  })));
  it("claims an item once and never more than what is left of the day's cap", () => withClient((c) => tx(c, async () => {
    await world(c, { cap: 1 });
    expect(await claim(c, 5)).toHaveLength(1);
    expect(await claim(c, 5)).toEqual([]);
  })));
  it("stores a draft that stays collected and keeps the run's flags", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await asService(c);
    const done = await scalar<{ status: string }>(c, "select notice_set_ai_draft($1, null, $2::jsonb, $3::jsonb)",
      [w.refs[0], JSON.stringify({ summary_en: "An invented summary line." }), JSON.stringify([{ code: "number_unsupported", value: "4" }])]);
    expect(done.status).toBe("collected");
    await actAsOwner(c);
    expect(await scalar<number>(c, "select jsonb_array_length(ai_flags) from notices where ref = $1", [w.refs[0]])).toBe(1);
  })));
});
