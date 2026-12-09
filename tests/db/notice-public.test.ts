// NT-N2, migration 0307. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
// All bodies, people, links and notices here are invented test data, created inside a transaction that is rolled back.
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createConstituency, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

let n = 0;
const uniq = (p: string) => `${p}-${Date.now().toString(36)}-${n++}`;
const WORD = "zzquarterly";

/** A verified body under a verified parent, a constituency, an administrator and a citizen; the board switched on. */
async function world(c: Client) {
  await actAsOwner(c);
  const [admin, citizen, other] = [await createUser(c, "admin"), await createUser(c, "citizen"), await createUser(c, "citizen")];
  const body = async (slug: string, parent: string | null) => {
    await c.query(`insert into gov_bodies (slug, kind, level, parent_id, name_bn, name_en, status, verified_by, verified_at, source_url, source_checked_at)
                   values ($1,'department','national',$2,'পরীক্ষা বিভাগ','Test department','verified',$3,now(),'https://e.test','2026-12-01')`, [slug, parent, admin]);
    return scalar<string>(c, "select id from gov_bodies where slug = $1", [slug]);
  };
  const parentSlug = uniq("parent"), slug = uniq("body");
  const parentId = await body(parentSlug, null);
  const bodyId = await body(slug, parentId);
  const seatId = await createConstituency(c);
  const seat = await scalar<string>(c, "select key from constituencies where id = $1", [seatId]);
  await c.query("update feature_flags set enabled = true where key = 'gov_notices'");
  return { admin, citizen, other, slug, parentSlug, bodyId, seatId, seat };
}
type World = Awaited<ReturnType<typeof world>>;

/** Writes a notice row directly, in any state, as the database owner. */
async function put(c: Client, w: World, status: string, o: { scope?: "national" | "constituency"; kind?: string; correctionOf?: string; title?: string } = {}) {
  await actAsOwner(c);
  const published = ["published", "withdrawn", "hidden"].includes(status);
  const { rows } = await c.query(
    `insert into notices (origin, status, issuer_body_id, kind, title_bn, summary_bn, scope_level, source_url, source_hash, published_at, approved_by,
                          withdraw_reason, withdrawn_at, hidden_reason, hidden_from, review_note, correction_of)
     values ($1::text, $2::text, $3, $4, $5, 'এটি কেবল পরীক্ষার জন্য লেখা একটি নোটিশ।', $6, $7::text, notice_url_hash($7::text), $8::timestamptz, $9,
             case when $2::text = 'withdrawn' then 'posted by mistake, please ignore' end, case when $2::text = 'withdrawn' then now() end,
             case when $2::text = 'hidden' then 'hidden for the test only' end, case when $2::text = 'hidden' then 'published' end,
             case when $2::text = 'rejected' then 'invented reason' end, $10)
     returning id, ref`,
    [status === "collected" ? "collector" : "admin", status, w.bodyId, o.kind ?? "notice", o.title ?? `পরীক্ষার নোটিশ ${WORD}`, o.scope ?? "national",
      `https://e.test/${uniq("n")}`, published ? new Date().toISOString() : null, published ? w.admin : null, o.correctionOf ?? null]);
  const row = rows[0] as { id: string; ref: string };
  if (o.scope === "constituency") await c.query("insert into notice_areas (notice_id, constituency_id) values ($1,$2)", [row.id, w.seatId]);
  return row;
}
const told = async (c: Client, user: string) => { await actAsOwner(c); return scalar<number>(c, "select count(*)::int from notifications where user_id = $1 and type = 'gov_notice'", [user]); };
const follow = async (c: Client, user: string, type: string, target: string) => { await actAs(c, user); await c.query("select add_follow($1,$2)", [type, target]); };
const optIn = async (c: Client, user: string) => {
  await actAsOwner(c);
  await c.query("insert into user_preferences (user_id, announcement_opt_in) values ($1, true) on conflict (user_id) do update set announcement_opt_in = true", [user]);
};

describe("public views", () => {
  it("show published notices and withdrawn tombstones only; nothing else, to visitors and to search", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const shown = await put(c, w, "published");
    const gone = await put(c, w, "withdrawn");
    const secret = [];
    for (const s of ["draft", "collected", "rejected", "hidden"]) secret.push((await put(c, w, s)).ref);
    await actAs(c, null);
    const refs = (await c.query("select ref from public_notices where issuer_slug = $1", [w.slug])).rows.map((r) => r.ref);
    expect(refs.sort()).toEqual([shown.ref, gone.ref].sort());
    const tomb = (await c.query("select state_label, summary_bn, source_url, withdraw_reason from public_notices where ref = $1", [gone.ref])).rows[0];
    expect(tomb).toEqual({ state_label: "withdrawn", summary_bn: null, source_url: null, withdraw_reason: "posted by mistake, please ignore" });
    const found = (await c.query("select ref from search_public($1, null, 50) where kind = 'notice'", [WORD])).rows.map((r) => r.ref);
    expect(found).toContain(shown.ref);
    for (const ref of [...secret, gone.ref]) expect(found).not.toContain(ref);
    const board = (await c.query("select ref from public_board_items where issuer_ref = $1", [w.slug])).rows.map((r) => r.ref);
    for (const ref of secret) expect(board).not.toContain(ref);
    expect((await attempt(c, "select 1 from notices")).ok).toBe(false);
  })));
  it("an unscanned stored PDF is not public; a link and an image are", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const p = await put(c, w, "published");
    await c.query("insert into notice_files (notice_id, kind, url) values ($1,'link','https://e.test/a.pdf')", [p.id]);
    for (const [path, mime] of [["a.pdf", "application/pdf"], ["b.jpg", "image/jpeg"]]) {
      await c.query("insert into notice_files (notice_id, kind, storage_path, mime_type, bytes, sha256) values ($1,'upload',$2,$3,10,$4)", [p.id, `${p.id}/${path}`, mime, path === "a.pdf" ? "a".repeat(64) : "b".repeat(64)]);
    }
    await actAs(c, null);
    const files = (await c.query("select kind, mime_type from public_notice_files where ref = $1 order by kind, mime_type", [p.ref])).rows;
    expect(files).toEqual([{ kind: "link", mime_type: null }, { kind: "upload", mime_type: "image/jpeg" }]);
  })));
  it("the board of a seat has its own notices and, unless switched off, national ones; a corrected notice says so", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const national = await put(c, w, "published");
    const local = await put(c, w, "published", { scope: "constituency" });
    const elsewhere = await createConstituency(c);
    const elsewhereKey = await scalar<string>(c, "select key from constituencies where id = $1", [elsewhere]);
    await actAs(c, null);
    const board = async (key: string, include: boolean) => (await c.query("select ref from public_area_board($1, null, $2, 50) where issuer_ref = $3", [key, include, w.slug])).rows.map((r) => r.ref).sort();
    expect(await board(w.seat, true)).toEqual([national.ref, local.ref].sort());
    expect(await board(w.seat, false)).toEqual([local.ref]);
    expect(await board(elsewhereKey, true)).toEqual([national.ref]);
    const fix = await put(c, w, "published", { correctionOf: national.id });
    await c.query("update notices set superseded_by = $2 where id = $1", [national.id, fix.id]);
    await actAs(c, null);
    expect((await c.query("select state_label, corrected_by from public_notices where ref = $1", [national.ref])).rows[0]).toEqual({ state_label: "corrected", corrected_by: fix.ref });
  })));
});

describe("follows and notifications", () => {
  it("a follower of the body above is told once; unhiding and a correction tell nobody again", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await follow(c, w.citizen, "gov_body", w.parentSlug);
    const p = await put(c, w, "published");
    expect(await told(c, w.citizen)).toBe(1);
    await c.query("update notices set status = 'hidden', hidden_reason = 'hidden for the test only', hidden_from = 'published' where id = $1", [p.id]);
    await c.query("update notices set status = 'published', hidden_reason = null, hidden_from = null where id = $1", [p.id]);
    await put(c, w, "published", { correctionOf: p.id });
    expect(await told(c, w.citizen)).toBe(1);
  })));
  it("area followers need the opt-in and a place the notice covers; the daily cap holds", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await follow(c, w.citizen, "area", w.seat);
    await follow(c, w.other, "area", w.seat);
    await optIn(c, w.citizen);
    await put(c, w, "published");
    expect(await told(c, w.citizen)).toBe(0);
    await put(c, w, "draft");
    const first = await put(c, w, "draft", { scope: "constituency" });
    await c.query("update notices set status = 'published', published_at = now(), approved_by = $2 where id = $1", [first.id, w.admin]);
    expect(await told(c, w.citizen)).toBe(1);
    expect(await told(c, w.other)).toBe(0);
    await c.query("update app_settings set value = '2'::jsonb where key = 'notice_notify_daily_cap'");
    for (let i = 0; i < 3; i++) {
      const d = await put(c, w, "draft", { scope: "constituency" });
      await c.query("update notices set status = 'published', published_at = now(), approved_by = $2 where id = $1", [d.id, w.admin]);
    }
    expect(await told(c, w.citizen)).toBe(2);
  })));
  it("a kind follower, an unknown kind, the personal list", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await follow(c, w.citizen, "notice_kind", "tender");
    await actAs(c, w.citizen);
    expect(await attempt(c, "select add_follow('notice_kind','gossip')")).toMatchObject({ ok: false, code: "JK002" });
    expect(await attempt(c, "select add_follow('gov_body','no-such-body')")).toMatchObject({ ok: false, code: "JK404" });
    const t = await put(c, w, "published", { kind: "tender" });
    await put(c, w, "published");
    expect(await told(c, w.citizen)).toBe(1);
    await actAs(c, w.citizen);
    const mine = (await c.query("select ref from me_notice_feed(50)")).rows.map((r) => r.ref);
    expect(mine).toEqual([t.ref]);
    await actAs(c, null);
    expect(await attempt(c, "select * from me_notice_feed(5)")).toMatchObject({ ok: false, code: "42501" });
  })));
});

describe("reports and open data", () => {
  it("a published notice can be reported and appears in the moderation queue; a draft cannot", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const p = await put(c, w, "published");
    const d = await put(c, w, "draft");
    await actAsOwner(c);
    await c.query("update auth.users set email_confirmed_at = now() where id = $1", [w.citizen]);
    await actAs(c, w.citizen);
    expect((await attempt(c, "select report_content('notice',$1,'false_information')", [p.ref])).ok).toBe(true);
    expect(await attempt(c, "select report_content('notice',$1,'false_information')", [d.ref])).toMatchObject({ ok: false, code: "JK404" });
    await actAs(c, w.admin, "aal2");
    expect((await c.query("select excerpt from moderation_queue(100) where target_type = 'notice' and target_ref = $1", [p.ref])).rows[0].excerpt).toContain(WORD);
  })));
  it("the four datasets are listed", () => withClient((c) => tx(c, async () => {
    await actAs(c, null);
    expect(await scalar<number>(c, "select count(*)::int from public_open_datasets where slug in ('gov-notices','gov-bodies','gov-office-holders','area-events')")).toBe(4);
  })));
});
