import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** WP 11: themes with source links (0106-0108). Needs the local database (Docker); not run where there is none. */
async function seed(c: Client, n = 6) {
  const area = await createConstituency(c);
  const key = await scalar<string>(c, "select key from constituencies where id = $1", [area]);
  const author = await createUser(c);
  const manager = await createUser(c, "staff"), officer = await createUser(c, "staff"), other = await createUser(c, "staff");
  await addMember(c, manager, area, "office_manager"); await addMember(c, officer, area, "case_officer");
  const otherArea = await createConstituency(c); await addMember(c, other, otherArea, "office_manager");
  const refs: string[] = [];
  for (let i = 0; i < n; i++) {
    const r = await c.query("insert into ideas (author_id, constituency_id, title, body, status) values ($1,$2,$3,$4,'published') returning ref", [author, area, `Road idea number ${i}`, `The road near the market needs repair, idea ${i}`]);
    refs.push(r.rows[0].ref as string);
  }
  const sources = (xs: string[]) => xs.map((ref) => ({ kind: "idea", ref }));
  const theme = (xs: string[], extra = {}) => ({ title: "Road repair", summary: "Several ideas ask for road repair near the market.", lang: "en", sources: sources(xs), ...extra });
  return { area, key, author, manager, officer, other, refs, theme };
}
const save = (c: Client, key: string, themes: unknown[], method = "ai") => attempt(c, "select save_theme_drafts($1,$2,'test-model',$3::jsonb)", [key, method, JSON.stringify(themes)]);

describe("themes (0106-0108)", () => {
  it("only staff who may publish can draft; the database checks every source is a public text of the area, at least two", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.officer);
    expect((await save(c, w.key, [w.theme(w.refs.slice(0, 2))])).ok, "case officer may not").toBe(false);
    await actAs(c, w.other);
    expect((await save(c, w.key, [w.theme(w.refs.slice(0, 2))])).ok, "another area's manager may not").toBe(false);
    await actAs(c, w.author);
    expect((await save(c, w.key, [w.theme(w.refs.slice(0, 2))])).ok, "a citizen may not").toBe(false);
    await actAs(c, w.manager);
    expect((await save(c, w.key, [w.theme(w.refs.slice(0, 1))])).ok, "one source is not a theme").toBe(false);
    expect((await save(c, w.key, [w.theme([...w.refs.slice(0, 2), "ID-0000-0"])])).ok, "an invented source").toBe(false);
    expect((await save(c, w.key, [w.theme(w.refs.slice(0, 2), { title: "x" })])).ok, "title too short").toBe(false);
    expect((await save(c, w.key, [w.theme(w.refs.slice(0, 3))], "magic")).ok, "unknown method").toBe(false);
    expect((await save(c, w.key, [w.theme(w.refs.slice(0, 3))])).ok).toBe(true);
    await actAsOwner(c);
    expect(await scalar(c, "select status from voice_themes where constituency_id = $1", [w.area])).toBe("draft");
    expect(await scalar(c, "select count(*)::int from audit_logs where action = 'theme.generated'")).toBeGreaterThanOrEqual(1);
  })));

  it("a draft is never public; approval needs a person with publish rights and writes an audit row", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.manager);
    await save(c, w.key, [w.theme(w.refs.slice(0, 3))]);
    await actAsOwner(c);
    const ref = await scalar<string>(c, "select ref from voice_themes where constituency_id = $1", [w.area]);
    await actAs(c, null);
    expect(await scalar(c, "select count(*)::int from public_themes where constituency_key = $1", [w.key]), "draft is not public").toBe(0);
    await actAs(c, w.officer);
    expect((await attempt(c, "select review_theme($1,'approve')", [ref])).ok, "case officer may not approve").toBe(false);
    await actAs(c, w.other);
    expect((await attempt(c, "select review_theme($1,'approve')", [ref])).ok, "another area may not").toBe(false);
    await actAs(c, w.manager);
    expect((await attempt(c, "select review_theme($1,'reject')", [ref])).ok, "reject needs a reason").toBe(false);
    expect((await attempt(c, "select review_theme($1,'approve')", [ref])).ok).toBe(true);
    expect((await attempt(c, "select review_theme($1,'approve')", [ref])).ok, "only a draft can be approved").toBe(false);
    await actAs(c, null);
    const row = (await c.query("select source_count, method, title from public_themes where constituency_key = $1", [w.key])).rows[0];
    expect(row).toMatchObject({ method: "ai", source_count: null });   // 3 sources: the exact count is hidden under 5
    expect((await c.query("select kind, ref from public_theme_sources where theme_ref = $1", [ref])).rowCount, "every source link is there").toBe(3);
    await actAsOwner(c);
    expect(await scalar(c, "select count(*)::int from audit_logs where action = 'theme.approve' and resource_id = $1", [ref])).toBe(1);
  })));

  it("the exact count shows from 5 sources; a hidden source drops out of the links at once", () => withClient((c) => tx(c, async () => {
    const w = await seed(c, 6);
    await actAs(c, w.manager);
    await save(c, w.key, [w.theme(w.refs.slice(0, 5))]);
    await actAsOwner(c);
    const ref = await scalar<string>(c, "select ref from voice_themes where constituency_id = $1", [w.area]);
    await actAs(c, w.manager);
    await attempt(c, "select review_theme($1,'approve')", [ref]);
    await actAs(c, null);
    expect(await scalar(c, "select source_count from public_themes where ref = $1", [ref])).toBe(5);
    await actAsOwner(c);
    await c.query("update ideas set status = 'hidden' where ref = $1", [w.refs[0]]);
    await actAs(c, null);
    expect(await scalar(c, "select source_count from public_themes where ref = $1", [ref]), "4 left: hidden count").toBeNull();
    expect((await c.query("select 1 from public_theme_sources where theme_ref = $1", [ref])).rowCount).toBe(4);
    await actAsOwner(c);
    await c.query("update ideas set status = 'hidden' where ref = any($1)", [w.refs.slice(1, 4)]);
    await actAs(c, null);
    expect((await c.query("select 1 from public_themes where ref = $1", [ref])).rowCount, "fewer than 2 sources left: the theme is not shown").toBe(0);
  })));

  it("staff of the area read drafts and sources; others and citizens read nothing; nobody writes the tables directly", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.manager);
    await save(c, w.key, [w.theme(w.refs.slice(0, 3))]);
    expect((await c.query("select 1 from voice_themes")).rowCount).toBe(1);
    expect((await c.query("select 1 from voice_theme_sources")).rowCount).toBe(3);
    expect((await attempt(c, "update voice_themes set status = 'approved'")).ok, "no direct update").toBe(false);
    expect((await attempt(c, "insert into voice_themes (constituency_id, title, summary, lang, method, batch_id) values ($1,'Title here','A summary of it','en','ai',gen_random_uuid())", [w.area])).ok, "no direct insert").toBe(false);
    await actAs(c, w.other);
    expect((await c.query("select 1 from voice_themes")).rowCount).toBe(0);
    await actAs(c, w.author);
    expect((await c.query("select 1 from voice_themes")).rowCount).toBe(0);
    await actAs(c, null);
    expect((await attempt(c, "select 1 from voice_themes")).ok, "anonymous has no table access").toBe(false);
    expect((await attempt(c, "select 1 from public_voice_items")).ok, "anonymous has no access to the raw item list").toBe(false);
  })));

  it("a new draft replaces the old draft; a rejected or withdrawn theme is out of sight and withdrawing needs an approved theme", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.manager);
    await save(c, w.key, [w.theme(w.refs.slice(0, 3))]);
    await save(c, w.key, [w.theme(w.refs.slice(1, 4))]);
    await actAsOwner(c);
    expect(await scalar(c, "select count(*)::int from voice_themes where constituency_id = $1 and status = 'draft'", [w.area])).toBe(1);
    expect(await scalar(c, "select count(*)::int from voice_themes where constituency_id = $1 and status = 'withdrawn'", [w.area])).toBe(1);
    const ref = await scalar<string>(c, "select ref from voice_themes where constituency_id = $1 and status = 'draft'", [w.area]);
    await actAs(c, w.manager);
    expect((await attempt(c, "select review_theme($1,'withdraw')", [ref])).ok, "a draft cannot be withdrawn").toBe(false);
    expect((await attempt(c, "select review_theme($1,'reject','Not about one topic')", [ref])).ok).toBe(true);
    await actAs(c, null);
    expect((await c.query("select 1 from public_themes")).rowCount).toBe(0);
  })));
});
