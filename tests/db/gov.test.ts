// NT-G1, migration 0302. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

let n = 0;
const slug = (p = "body") => `${p}-${Date.now().toString(36)}-${n++}`;
const SRC = { source_url: "https://example.test/list", source_checked_at: "2026-12-01" };
const body = (extra: Record<string, unknown> = {}) => ({ slug: slug(), kind: "ministry", level: "national", name_bn: "মন্ত্রণালয়", name_en: "Ministry", ...SRC, ...extra });
const upsert = (c: Client, b: Record<string, unknown>) => attempt(c, "select gov_body_upsert($1::jsonb) as r", [JSON.stringify(b)]);
const verify = (c: Client, s: string, decision = "verify", note: string | null = null) => attempt(c, "select gov_body_verify($1,$2,$3) as r", [s, decision, note]);
const status = (c: Client, s: string) => scalar<string>(c, "select status from gov_bodies where slug=$1", [s]);
const inView = async (c: Client, s: string) => ((await c.query("select 1 from public_gov_bodies where slug=$1", [s])).rowCount ?? 0) > 0;

/** Two administrators; the first one is acting. */
async function admins(c: Client) {
  const a1 = await createUser(c, "admin"), a2 = await createUser(c, "admin");
  await actAs(c, a1);
  return { a1, a2 };
}
/** A verified body, created by a1 and verified by a2; ends with a1 acting again. */
async function verifiedBody(c: Client, a1: string, a2: string, extra: Record<string, unknown> = {}) {
  const b = body(extra);
  await actAs(c, a1); expect((await upsert(c, b)).ok).toBe(true);
  await actAs(c, a2); expect((await verify(c, b.slug as string)).ok).toBe(true);
  await actAs(c, a1);
  return b.slug as string;
}
async function unit(c: Client, level: string, parent: string | null, name: string) {
  const code = slug(level[0]);
  await c.query("insert into admin_units (level, code, name_bn, name_en, parent_id) values ($1,$2,$3,$4,$5)", [level, code, `${name}-bn`, name, parent]);
  return { code, id: await scalar<string>(c, "select id from admin_units where code=$1", [code]) };
}
const holder = (b: string, extra: Record<string, unknown> = {}) => ({ body_slug: b, name_bn: "নাম", name_en: "Name", title: "minister", term_start: "2026-01-01", source_url: "https://example.test/p", source_checked_at: "2026-12-01", ...extra });
const saveHolder = (c: Client, h: Record<string, unknown>) => attempt(c, "select office_holder_save($1::jsonb) as r", [JSON.stringify(h)]);
const hid = (r: { ok: boolean; rows?: Record<string, unknown>[] }) => (r.rows![0].r as { id: string }).id;

describe("hierarchy guard", () => {
  it("a local body needs a unit at the matching level; a national body has none", () => withClient((c) => tx(c, async () => {
    const div = await unit(c, "division", null, "Div");
    const dis = await unit(c, "district", div.id, "Dis");
    const upz = await unit(c, "upazila", dis.id, "Upz");
    const un = await unit(c, "union", upz.id, "Un");
    const ins = (kind: string, level: string, unitId: string | null) => attempt(c, "insert into gov_bodies (slug, kind, level, admin_unit_id, name_bn, name_en) values ($1,$2,$3,$4,'নাম','Name')", [slug(), kind, level, unitId]);
    expect(await ins("union_parishad", "union", null)).toMatchObject({ ok: false, code: "JK002" });
    expect(await ins("union_parishad", "union", dis.id)).toMatchObject({ ok: false, code: "JK002" });
    expect(await ins("union_parishad", "district", un.id)).toMatchObject({ ok: false, code: "JK002" });
    expect((await ins("union_parishad", "union", un.id)).ok).toBe(true);
    expect(await ins("ministry", "national", un.id)).toMatchObject({ ok: false, code: "JK002" });
  })));
  it("blocks a cycle, a body under a lower-level body, and a parent in another country", () => withClient((c) => tx(c, async () => {
    const a = slug(), b = slug();
    await c.query("insert into gov_bodies (slug, kind, level, name_bn, name_en) values ($1,'ministry','national','নাম','Body A'), ($2,'department','national','নাম','Body B')", [a, b]);
    await c.query("update gov_bodies set parent_id = (select id from gov_bodies where slug=$1) where slug=$2", [a, b]);
    expect(await attempt(c, "update gov_bodies set parent_id = (select id from gov_bodies where slug=$2) where slug=$1", [a, b])).toMatchObject({ ok: false, code: "JK002" });
    expect(await attempt(c, "update gov_bodies set parent_id = id where slug=$1", [a])).toMatchObject({ ok: false, code: "JK002" });
    const div = await unit(c, "division", null, "Div2"); const dis = await unit(c, "district", div.id, "Dis2");
    const low = slug();
    await c.query("insert into gov_bodies (slug, kind, level, admin_unit_id, name_bn, name_en) values ($1,'district_administration','district',$2,'নাম','Low')", [low, dis.id]);
    expect(await attempt(c, "insert into gov_bodies (slug, kind, level, parent_id, name_bn, name_en) values ($1,'ministry','national',(select id from gov_bodies where slug=$2),'নাম','Up')", [slug(), low])).toMatchObject({ ok: false, code: "JK002" });
    expect(await attempt(c, "insert into gov_bodies (slug, country_code, kind, level, parent_id, name_bn, name_en) values ($1,'NP','ministry','national',(select id from gov_bodies where slug=$2),'নাম','Far')", [slug(), a])).toMatchObject({ ok: false, code: "JK002" });
  })));
  it("the official website must sit on an official domain; domains must be valid", () => withClient((c) => tx(c, async () => {
    await admins(c);
    expect(await upsert(c, body({ official_domains: ["test.gov.bd"], website_url: "https://other.example" }))).toMatchObject({ ok: false, code: "JK002" });
    expect(await upsert(c, body({ official_domains: ["not a domain"] }))).toMatchObject({ ok: false, code: "JK002" });
    expect((await upsert(c, body({ official_domains: ["test.gov.bd"], website_url: "https://www.test.gov.bd/en" }))).ok).toBe(true);
  })));
});

describe("two-person rule for bodies", () => {
  it("the creator cannot verify (JK003); a different administrator or a moderator can; a citizen cannot", () => withClient((c) => tx(c, async () => {
    const mod = await createUser(c, "moderator"), cit = await createUser(c, "citizen"); // made before anyone is signed in
    const { a1, a2 } = await admins(c);
    const b = body(); expect((await upsert(c, b)).ok).toBe(true);
    expect(await status(c, b.slug as string)).toBe("draft");
    expect(await verify(c, b.slug as string)).toMatchObject({ ok: false, code: "JK003" });
    await actAs(c, cit); expect(await verify(c, b.slug as string)).toMatchObject({ ok: false, code: "42501" });
    await actAs(c, mod); expect((await verify(c, b.slug as string)).ok).toBe(true);
    expect(await status(c, b.slug as string)).toBe("verified");
    void a1; void a2;
  })));
  it("a table constraint backs it up: a body cannot be verified by its own creator even by direct SQL", () => withClient((c) => tx(c, async () => {
    const u = await createUser(c, "admin");
    expect(await attempt(c, "insert into gov_bodies (slug, kind, level, name_bn, name_en, status, created_by, verified_by, verified_at, source_url, source_checked_at) values ($1,'ministry','national','নাম','Xx','verified',$2,$2,now(),'https://e.test','2026-12-01')", [slug(), u])).toMatchObject({ ok: false });
  })));
  it("verification needs the source link and the check date", () => withClient((c) => tx(c, async () => {
    const { a2 } = await admins(c);
    const b = body({ source_url: null, source_checked_at: null }); expect((await upsert(c, b)).ok).toBe(true);
    await actAs(c, a2); expect(await verify(c, b.slug as string)).toMatchObject({ ok: false, code: "JK002" });
  })));
  it("only a verified body is public; editing its content sends it back to draft; an unchanged repeat keeps it verified", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c);
    const s = await verifiedBody(c, a1, a2);
    await actAsOwner(c); expect(await inView(c, s)).toBe(true);
    await actAs(c, a1);
    const same = await scalar<{ action: string }>(c, "select gov_body_upsert($1::jsonb)", [JSON.stringify({ slug: s, name_en: "Ministry" })]);
    expect(same.action).toBe("unchanged");
    expect(await status(c, s)).toBe("verified");
    const edited = await scalar<{ action: string; status: string }>(c, "select gov_body_upsert($1::jsonb)", [JSON.stringify({ slug: s, name_en: "Ministry of Changes" })]);
    expect(edited).toMatchObject({ action: "updated", status: "draft" });
    await actAsOwner(c); expect(await inView(c, s)).toBe(false);
  })));
  it("reject needs a reason and stays draft; deactivate hides; reactivate returns to draft", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c);
    const b = body(); await upsert(c, b);
    await actAs(c, a2);
    expect(await verify(c, b.slug as string, "reject")).toMatchObject({ ok: false, code: "JK002" });
    expect((await verify(c, b.slug as string, "reject", "the source does not list it")).ok).toBe(true);
    expect(await status(c, b.slug as string)).toBe("draft");
    await verify(c, b.slug as string);
    expect((await verify(c, b.slug as string, "deactivate", "merged into another ministry")).ok).toBe(true);
    expect(await status(c, b.slug as string)).toBe("inactive");
    await verify(c, b.slug as string, "reactivate");
    expect(await status(c, b.slug as string)).toBe("draft");
    void a1;
  })));
  it("only administrators create or edit bodies", () => withClient((c) => tx(c, async () => {
    const mod = await createUser(c, "moderator"); await actAs(c, mod);
    expect(await upsert(c, body())).toMatchObject({ ok: false, code: "42501" });
  })));
  it("every step leaves an audit entry", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c);
    const s = await verifiedBody(c, a1, a2);
    await actAsOwner(c);
    const actions = (await c.query("select action from audit_logs where resource_type='gov_body' and resource_id=$1", [s])).rows.map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(["gov_body.created", "gov_body.verify"]));
  })));
});

describe("public views show only verified bodies and checked holders", () => {
  it("anonymous reads the views but not the tables; the parent shows only while it is verified", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c);
    const parent = body(); await upsert(c, parent);
    const kid = body({ kind: "department", parent_slug: parent.slug });
    await upsert(c, kid);
    await actAs(c, a2); await verify(c, kid.slug as string);
    await actAsOwner(c);
    await c.query("set local role anon");
    expect((await c.query("select parent_slug from public_gov_bodies where slug=$1", [kid.slug])).rows[0].parent_slug).toBeNull();
    expect(await attempt(c, "select * from gov_bodies")).toMatchObject({ ok: false });
    expect(await attempt(c, "select * from gov_office_holders")).toMatchObject({ ok: false });
    await actAsOwner(c);
    await actAs(c, a2); await verify(c, parent.slug as string);
    await actAsOwner(c); await c.query("set local role anon");
    expect((await c.query("select parent_slug from public_gov_bodies where slug=$1", [kid.slug])).rows[0].parent_slug).toBe(parent.slug);
    void a1;
  })));
});

describe("office holders: sourced, two-person publish, ended terms", () => {
  it("there is no seed of people", () => withClient((c) => tx(c, async () => {
    expect(await scalar<number>(c, "select count(*)::int from gov_office_holders")).toBe(0);
  })));
  it("a holder needs one https source and a check date; dates may not be in the future", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c); const b = await verifiedBody(c, a1, a2);
    expect(await saveHolder(c, holder(b, { source_url: "http://example.test" }))).toMatchObject({ ok: false });
    expect(await saveHolder(c, holder(b, { source_checked_at: "2999-01-01" }))).toMatchObject({ ok: false, code: "JK002" });
    expect(await saveHolder(c, holder(b, { term_start: "2999-01-01" }))).toMatchObject({ ok: false, code: "JK002" });
    expect(await saveHolder(c, holder("no-such-body"))).toMatchObject({ ok: false, code: "JK002" });
    expect((await saveHolder(c, holder(b))).ok).toBe(true);
  })));
  it("the creator cannot publish (JK003 self_review); a different person can; the body must be verified", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c);
    const draftBody = body(); await upsert(c, draftBody);
    const h0 = hid(await saveHolder(c, holder(draftBody.slug as string)) as never);
    await actAs(c, a2); expect(await attempt(c, "select office_holder_publish($1)", [h0])).toMatchObject({ ok: false, code: "JK003" });
    await actAs(c, a1);
    const b = await verifiedBody(c, a1, a2);
    const h = hid(await saveHolder(c, holder(b)) as never);
    expect(await attempt(c, "select office_holder_publish($1)", [h])).toMatchObject({ ok: false, code: "JK003" });
    await actAs(c, a2); expect((await attempt(c, "select office_holder_publish($1)", [h])).ok).toBe(true);
    await actAsOwner(c);
    expect((await c.query("select status, name_en from public_gov_office_holders where id=$1", [h])).rows[0]).toMatchObject({ status: "published" });
  })));
  it("a body has one current minister: end the first term before the next is published", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c); const b = await verifiedBody(c, a1, a2);
    const h1 = hid(await saveHolder(c, holder(b)) as never);
    const h2 = hid(await saveHolder(c, holder(b, { name_en: "Next", term_start: "2026-06-01" })) as never);
    await actAs(c, a2);
    expect((await attempt(c, "select office_holder_publish($1)", [h1])).ok).toBe(true);
    expect(await attempt(c, "select office_holder_publish($1)", [h2])).toMatchObject({ ok: false, code: "JK003" });
    expect(await attempt(c, "select office_holder_end_term($1,$2)", [h1, "2025-12-31"])).toMatchObject({ ok: false, code: "JK002" }); // before the start date
    expect((await attempt(c, "select office_holder_end_term($1,$2)", [h1, "2026-05-31"])).ok).toBe(true);
    expect((await attempt(c, "select office_holder_publish($1)", [h2])).ok).toBe(true);
    await actAsOwner(c);
    const rows = (await c.query("select status from public_gov_office_holders where body_slug=$1 order by term_start", [b])).rows.map((r) => r.status);
    expect(rows).toEqual(["ended", "published"]);
  })));
  it("editing a published holder sends it back to draft; an ended one cannot be edited", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c); const b = await verifiedBody(c, a1, a2);
    const h = hid(await saveHolder(c, holder(b)) as never);
    await actAs(c, a2); await attempt(c, "select office_holder_publish($1)", [h]);
    await actAs(c, a1);
    expect((await saveHolder(c, { ...holder(b), id: h, portfolio_note: "Updated note" })).ok).toBe(true);
    expect(await scalar<string>(c, "select status from gov_office_holders where id=$1", [h])).toBe("draft");
    await actAs(c, a2); await attempt(c, "select office_holder_publish($1)", [h]); await attempt(c, "select office_holder_end_term($1,$2)", [h, "2026-05-31"]);
    await actAs(c, a1);
    expect(await saveHolder(c, { ...holder(b), id: h, portfolio_note: "Too late" })).toMatchObject({ ok: false, code: "JK003" });
  })));
  it("withdraw needs a reason, hides the record at once and cannot be reopened", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c); const b = await verifiedBody(c, a1, a2);
    const h = hid(await saveHolder(c, holder(b)) as never);
    await actAs(c, a2); await attempt(c, "select office_holder_publish($1)", [h]);
    expect(await attempt(c, "select office_holder_withdraw($1,$2)", [h, "no"])).toMatchObject({ ok: false, code: "JK002" });
    expect((await attempt(c, "select office_holder_withdraw($1,$2)", [h, "the source was misread"])).ok).toBe(true);
    await actAsOwner(c);
    expect((await c.query("select 1 from public_gov_office_holders where id=$1", [h])).rowCount).toBe(0);
    await actAs(c, a1);
    expect(await saveHolder(c, { ...holder(b), id: h })).toMatchObject({ ok: false, code: "JK003" });
  })));
  it("holders of a body that is no longer verified disappear from the public view", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c); const b = await verifiedBody(c, a1, a2);
    const h = hid(await saveHolder(c, holder(b)) as never);
    await actAs(c, a2); await attempt(c, "select office_holder_publish($1)", [h]);
    await verify(c, b, "deactivate", "the body was closed");
    await actAsOwner(c);
    expect((await c.query("select 1 from public_gov_office_holders where id=$1", [h])).rowCount).toBe(0);
  })));
});

describe("import, agency link and category map", () => {
  const src = { name: "Official list (test)", url: "https://example.test/list", license: "public record", fetched_at: "2026-12-01" };
  it("imports a sourced list as drafts, parent first, and a repeat changes nothing", () => withClient((c) => tx(c, async () => {
    await admins(c);
    const p = slug("p"), k = slug("k");
    const items = JSON.stringify([{ slug: p, kind: "ministry", level: "national", name_bn: "কখ", name_en: "Parent Ministry" }, { slug: k, kind: "department", level: "national", parent_slug: p, name_bn: "খগ", name_en: "Kid Dept" }]);
    const r1 = await scalar<{ created: number }>(c, "select gov_bodies_import($1::jsonb,$2::jsonb)", [JSON.stringify(src), items]);
    expect(r1.created).toBe(2);
    expect(await status(c, k)).toBe("draft");
    expect(await scalar<string>(c, "select source_url from gov_bodies where slug=$1", [k])).toBe(src.url);
    const r2 = await scalar<{ created: number; unchanged: number }>(c, "select gov_bodies_import($1::jsonb,$2::jsonb)", [JSON.stringify(src), items]);
    expect(r2).toMatchObject({ created: 0, unchanged: 2 });
  })));
  it("refuses a missing source, an unknown parent, too many items and a non-administrator", () => withClient((c) => tx(c, async () => {
    const item = (extra: Record<string, unknown> = {}) => ({ slug: slug(), kind: "ministry", level: "national", name_bn: "কখ", name_en: "Name", ...extra });
    const imp = (s: unknown, items: unknown) => attempt(c, "select gov_bodies_import($1::jsonb,$2::jsonb)", [JSON.stringify(s), JSON.stringify(items)]);
    const mod = await createUser(c, "moderator"); await actAs(c, mod);
    expect(await imp(src, [item()])).toMatchObject({ ok: false, code: "42501" });
    await actAsOwner(c); const a = await createUser(c, "admin"); await actAs(c, a);
    expect(await imp({ ...src, license: "" }, [item()])).toMatchObject({ ok: false, code: "JK002" });
    expect(await imp(src, [item({ parent_slug: "no-such-parent" })])).toMatchObject({ ok: false, code: "JK002" });
    expect(await imp(src, Array.from({ length: 501 }, () => item()))).toMatchObject({ ok: false, code: "JK002" });
    expect(await imp(src, [])).toMatchObject({ ok: false, code: "JK002" });
  })));
  it("links an agency to a body and unlinks it; admin only; audited", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c); const b = await verifiedBody(c, a1, a2);
    const key = slug("ag");
    await actAsOwner(c);
    await c.query("insert into agencies (name_bn, name_en, categories, source, key) values ('এ','A','{}','t',$1)", [key]);
    await actAs(c, a1);
    expect((await attempt(c, "select link_agency_body($1,$2)", [key, b])).ok).toBe(true);
    expect(await scalar<string>(c, "select gov_body_id from agencies where key=$1", [key])).toBe(await scalar<string>(c, "select id from gov_bodies where slug=$1", [b]));
    expect((await attempt(c, "select link_agency_body($1,null)", [key])).ok).toBe(true);
    expect(await scalar(c, "select gov_body_id from agencies where key=$1", [key])).toBeNull();
    expect(await attempt(c, "select link_agency_body('no-such-agency',$1)", [b])).toMatchObject({ ok: false, code: "JK404" });
    await actAsOwner(c); const cit = await createUser(c, "citizen"); await actAs(c, cit);
    expect(await attempt(c, "select link_agency_body($1,$2)", [key, b])).toMatchObject({ ok: false, code: "42501" });
  })));
  it("sets, changes and removes a category-to-body entry; the basis is checked; admin only", () => withClient((c) => tx(c, async () => {
    const { a1, a2 } = await admins(c); const b = await verifiedBody(c, a1, a2);
    expect((await attempt(c, "select set_category_body('roads',$1,'primary')", [b])).ok).toBe(true);
    expect((await attempt(c, "select set_category_body('roads',$1,'oversight','note')", [b])).ok).toBe(true);
    expect(await scalar<string>(c, "select basis from category_gov_bodies where category='roads' and gov_body_id=(select id from gov_bodies where slug=$1)", [b])).toBe("oversight");
    expect(await attempt(c, "select set_category_body('roads',$1,'owner')", [b])).toMatchObject({ ok: false, code: "JK002" });
    expect(await attempt(c, "select set_category_body('no-such-category',$1,'primary')", [b])).toMatchObject({ ok: false, code: "JK002" });
    expect((await attempt(c, "select set_category_body('roads',$1,'primary',null,true)", [b])).ok).toBe(true);
    expect(await scalar<number>(c, "select count(*)::int from category_gov_bodies where gov_body_id=(select id from gov_bodies where slug=$1)", [b])).toBe(0);
    await actAsOwner(c); // a moderator is not allowed
    const mod = await createUser(c, "moderator"); await actAs(c, mod);
    expect(await attempt(c, "select set_category_body('roads',$1,'primary')", [b])).toMatchObject({ ok: false, code: "42501" });
  })));
  it("the server flag exists and is off", () => withClient((c) => tx(c, async () => {
    expect((await c.query("select enabled, data_status from feature_flags where key='gov_directory'")).rows[0]).toMatchObject({ enabled: false, data_status: "planned" });
  })));
});
