// NT-C1, migration 0305. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
// All bodies, links and titles here are invented test data, created inside a transaction that is rolled back.
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

let n = 0;
const uniq = (p: string) => `${p}-${Date.now().toString(36)}-${n++}`;
const HOST = "https://collector.example.test";

async function asService(c: Client) {
  await actAsOwner(c);
  await c.query("set local role service_role");
  await c.query("select set_config('request.jwt.claims', '{\"role\":\"service_role\"}', true)");
}

/** A verified invented body, an allowlisted test domain, one enabled collector source and (unless off) the collector switched on. */
async function world(c: Client, o: { on?: boolean; maxNew?: number } = {}) {
  await actAsOwner(c);
  const [admin, citizen] = [await createUser(c, "admin"), await createUser(c, "citizen")];
  const slug = uniq("body"), key = uniq("src");
  await c.query("insert into gov_source_domains (suffix, reason) values ('example.test', 'invented test domain for this transaction') on conflict (suffix) do nothing");
  await c.query(`insert into gov_bodies (slug, kind, level, name_bn, name_en, status, verified_by, verified_at, source_url, source_checked_at)
                 values ($1,'department','national','পরীক্ষা বিভাগ','Test department','verified',$2,now(),'https://e.test','2026-12-01')`, [slug, admin]);
  await actAs(c, admin, "aal2");
  await c.query("select register_ingestion_source($1,'Sample source','gov_notices',$2,'invented licence','rss',$3,p_max_new => $4)", [key, `${HOST}/feed`, slug, o.maxNew ?? 20]);
  await c.query("select review_ingestion_licence($1, true, current_date, true)", [key]);
  await actAsOwner(c);
  await c.query("update feature_flags set enabled = $1 where key = 'notice_collector'", [o.on ?? true]);
  const sourceId = await scalar<string>(c, "select id from ingestion_sources where key = $1", [key]);
  return { admin, citizen, slug, key, sourceId };
}
type Staged = { created: number; merged: number; duplicates: number; invalid: number; rejected_personal_data: number; deferred: number; refs: string[] };
async function stage(c: Client, sourceId: string, items: unknown[]) {
  await asService(c);
  const runId = await scalar<string>(c, "select ingest_begin_run($1)", [sourceId]);
  return scalar<Staged>(c, "select notice_stage_collected($1, $2::jsonb)", [runId, JSON.stringify(items)]);
}
const item = (extra: Record<string, unknown> = {}) => ({ url: `${HOST}/n/${uniq("n")}`, title: "Sample invented notice", ...extra });

describe("registering a collector source", () => {
  it("needs an official address, a parser and a verified issuer; a direct write cannot slip another address in", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.admin, "aal2");
    for (const sql of [
      `select register_ingestion_source('t-bad-1','Sample bad','gov_notices','https://evil.invalid/x','invented','rss','${w.slug}')`,
      `select register_ingestion_source('t-bad-2','Sample bad','gov_notices','${HOST}/x','invented','rss')`,
      `select register_ingestion_source('t-bad-3','Sample bad','gov_notices','${HOST}/x','invented','rss','no-such-body')`,
      `select register_ingestion_source('t-bad-4','Sample bad','osm','${HOST}/x','invented','rss','${w.slug}')`,
    ]) expect((await attempt(c, sql)), sql).toMatchObject({ ok: false, code: "JK002" });
    await actAs(c, w.citizen);
    expect(await attempt(c, `select register_ingestion_source('t-bad-5','Sample bad','gov_notices','${HOST}/x','invented','rss','${w.slug}')`)).toMatchObject({ ok: false, code: "42501" });
    await actAsOwner(c);
    expect(await attempt(c, "update ingestion_sources set url = 'https://evil.invalid/x' where key = $1", [w.key])).toMatchObject({ ok: false, code: "JK002" });
  })));
  it("a notice source is due only while the collector is on", () => withClient((c) => tx(c, async () => {
    const w = await world(c, { on: false });
    await asService(c);
    expect(await scalar<number>(c, "select count(*)::int from ingest_due_sources() where key = $1", [w.key])).toBe(0);
    await actAsOwner(c);
    await c.query("update feature_flags set enabled = true where key = 'notice_collector'");
    await asService(c);
    expect(await scalar<number>(c, "select count(*)::int from ingest_due_sources() where key = $1 and parser = 'rss'", [w.key])).toBe(1);
  })));
});

describe("staging", () => {
  it("only the service role stages, only while the collector is on", () => withClient((c) => tx(c, async () => {
    const w = await world(c, { on: false });
    await asService(c);
    const runId = await scalar<string>(c, "select ingest_begin_run($1)", [w.sourceId]);
    expect(await attempt(c, "select notice_stage_collected($1, '[]'::jsonb)", [runId])).toMatchObject({ ok: false, code: "JK003" });
    await actAs(c, w.admin, "aal2");
    expect(await attempt(c, "select notice_stage_collected($1, '[]'::jsonb)", [runId])).toMatchObject({ ok: false, code: "42501" });
    expect(await attempt(c, "select notice_known_urls(array['https://collector.example.test/x'])")).toMatchObject({ ok: false, code: "42501" });
  })));

  it("stages as collected, which neither a visitor nor a citizen can read; the same link is never a second notice", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const url = `${HOST}/n/${uniq("a")}`;
    const first = await stage(c, w.sourceId, [item({ url, title: "পরীক্ষার নমুনা নোটিশ", memo_no: "১১.২২.০০০০.৩৩৩.৪৪.০০১.২৬", issued_on: "2026-03-01" })]);
    expect(first.created).toBe(1);
    await actAsOwner(c);
    const row = (await c.query("select status, origin, memo_no, title_bn, title_en, summary_bn, body_bn from notices where ref = $1", [first.refs[0]])).rows[0];
    expect(row).toEqual({ status: "collected", origin: "collector", memo_no: "11.22.0000.333.44.001.26", title_bn: "পরীক্ষার নমুনা নোটিশ", title_en: null, summary_bn: null, body_bn: null });
    for (const who of [null, w.citizen]) {
      await actAs(c, who);
      const seen = await attempt(c, "select 1 from notices where ref = $1", [first.refs[0]]);
      expect(seen.ok ? seen.rowCount : 0).toBe(0);
    }
    expect(await stage(c, w.sourceId, [item({ url })])).toMatchObject({ created: 0, duplicates: 1 });
  })));

  it("the same memo number or the same file elsewhere is recorded on the first notice; a rejected one is not collected again", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const sha = "a".repeat(64);
    const a = await stage(c, w.sourceId, [item({ memo_no: "55.66.7777.888.99.002.26" }), item({ title: "Sample file notice", attachments: [{ url: `${HOST}/f/one.pdf`, sha256: sha, mime: "application/pdf" }] })]);
    expect(a.created).toBe(2);
    const b = await stage(c, w.sourceId, [item({ memo_no: "55.66.7777.888.99.002.26" }), item({ attachments: [{ url: `${HOST}/f/two.pdf`, sha256: sha }] })]);
    expect(b).toMatchObject({ created: 0, merged: 2 });
    await actAsOwner(c);
    await c.query("update notices set status = 'rejected', review_note = 'invented test reason for rejecting' where ref = $1", [a.refs[0]]);
    expect(await stage(c, w.sourceId, [item({ memo_no: "55.66.7777.888.99.002.26" })])).toMatchObject({ created: 0, duplicates: 1 });
  })));

  it("refuses personal data, bad links and markup; stops at the cap per run", () => withClient((c) => tx(c, async () => {
    const w = await world(c, { maxNew: 1 });
    const out = await stage(c, w.sourceId, [
      item({ title: "Call 01712345678 about this invented thing" }),
      item({ url: "https://evil.invalid/x" }),
      item({ title: "<b>marked up</b>" }),
      item({ issued_on: "2026-02-31" }),
      item(),
      item(),
    ]);
    expect(out).toMatchObject({ created: 1, rejected_personal_data: 1, invalid: 3, deferred: 1 });
  })));
});
