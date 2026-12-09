// NT-A1, migration 0301. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createConstituency, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

let n = 0;
const code = (p: string) => `${p}${Date.now().toString(36)}${n++}`.slice(0, 40);
async function unit(c: Client, level: string, parent: string | null, name: string) {
  const cd = code(level[0]);
  await c.query("insert into admin_units (level, code, name_bn, name_en, parent_id) values ($1,$2,$3,$4,$5)", [level, cd, `${name}-bn`, name, parent]);
  return { code: cd, id: await scalar<string>(c, "select id from admin_units where code=$1", [cd]) };
}
/** division > district > upazila (two) > union under the first upazila */
async function tree(c: Client) {
  const div = await unit(c, "division", null, "Testdiv");
  const dis = await unit(c, "district", div.id, `Testpur${n}`);
  const up1 = await unit(c, "upazila", dis.id, "Alpha");
  const up2 = await unit(c, "upazila", dis.id, "Beta");
  const un1 = await unit(c, "union", up1.id, "Gamma");
  return { div, dis, up1, up2, un1 };
}
const link = (c: Client, cid: string, unitId: string) => c.query("insert into constituency_units (constituency_id, unit_id) values ($1,$2)", [cid, unitId]);
const rel = async (c: Client, key: string) => Object.fromEntries((await c.query("select code, relation from constituency_relevant_units($1)", [key])).rows.map((r) => [r.code, r.relation]));

describe("area_children (the shape src/lib/areas-api.ts expects)", () => {
  it("no parent gives districts; a parent gives its children with labels, and an unknown parent gives an empty list", () => withClient((c) => tx(c, async () => {
    const t = await tree(c);
    const top = await scalar<{ level: string; areas: { id: string }[] }>(c, "select area_children()");
    expect(top.level).toBe("district");
    expect(top.areas.map((a) => a.id)).toContain(t.dis.code);
    const kids = await scalar<{ level: string; label_en: string; areas: { id: string; name_en: string }[] }>(c, "select area_children($1)", [t.dis.code]);
    expect(kids).toMatchObject({ level: "upazila", label_en: "Upazila" });
    expect(kids.areas.map((a) => a.name_en)).toEqual(["Alpha", "Beta"]);
    expect((await scalar<{ areas: unknown[] }>(c, "select area_children('no-such-code')")).areas).toEqual([]);
  })));
  it("is readable by the public", () => withClient((c) => tx(c, async () => {
    await c.query("set local role anon");
    expect((await attempt(c, "select area_children()")).ok).toBe(true);
  })));
});

describe("constituency_relevant_units and area_constituencies: closure and fallback", () => {
  it("a constituency covering one upazila: covered, its ancestors and its descendants", () => withClient((c) => tx(c, async () => {
    const t = await tree(c);
    const A = await createConstituency(c);
    const key = await scalar<string>(c, "select key from constituencies where id=$1", [A]);
    await link(c, A, t.up1.id);
    expect(await rel(c, key)).toMatchObject({ [t.up1.code]: "covered", [t.dis.code]: "ancestor", [t.div.code]: "ancestor", [t.un1.code]: "descendant" });
    expect(await rel(c, key)).not.toHaveProperty(t.up2.code);
  })));
  it("with no units loaded, the district named on the constituency stands in", () => withClient((c) => tx(c, async () => {
    const t = await tree(c);
    const A = await createConstituency(c);
    const name = await scalar<string>(c, "select name_en from admin_units where code=$1", [t.dis.code]);
    await c.query("update constituencies set district=$2 where id=$1", [A, name]);
    const key = await scalar<string>(c, "select key from constituencies where id=$1", [A]);
    const r = await rel(c, key);
    expect(r[t.dis.code]).toBe("district_fallback");
    expect(r[t.un1.code]).toBe("district_fallback");
  })));
  it("an area inside one covered unit has a single certain match; two seats make it uncertain", () => withClient((c) => tx(c, async () => {
    const t = await tree(c);
    const A = await createConstituency(c), B = await createConstituency(c);
    await link(c, A, t.up1.id);
    let r = await scalar<{ key: string; certain: boolean; relation: string }[]>(c, "select area_constituencies($1)", [t.un1.code]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ relation: "covering", certain: true });
    await link(c, B, t.up1.id);
    r = await scalar(c, "select area_constituencies($1)", [t.un1.code]);
    expect(r).toHaveLength(2);
    expect(r.every((x) => x.certain === false)).toBe(true);
  })));
  it("a seat that covers only part of an area is 'partial' and never certain", () => withClient((c) => tx(c, async () => {
    const t = await tree(c);
    const A = await createConstituency(c);
    await link(c, A, t.un1.id);
    const r = await scalar<{ relation: string; certain: boolean }[]>(c, "select area_constituencies($1)", [t.up1.code]);
    expect(r[0]).toMatchObject({ relation: "partial", certain: false });
  })));
  it("an unknown or invalid code gives an empty list", () => withClient((c) => tx(c, async () => {
    expect(await scalar(c, "select area_constituencies('no-such')")).toEqual([]);
    expect(await scalar(c, "select area_constituencies('bad code!')")).toEqual([]);
  })));
});

describe("import_constituency_units: sourced, reviewed, admin only, audited", () => {
  const src = { name: "Delimitation gazette (test)", url: "https://example.test/gazette", license: "public record", fetched_at: "2026-12-09", reviewed_by: "Second Person" };
  it("refuses anyone but an admin, and a source without the reviewer", () => withClient((c) => tx(c, async () => {
    const t = await tree(c); const A = await createConstituency(c);
    const key = await scalar<string>(c, "select key from constituencies where id=$1", [A]);
    const items = JSON.stringify([{ constituency_key: key, unit_codes: [t.up1.code] }]);
    const citizen = await createUser(c); await actAs(c, citizen);
    expect(await attempt(c, "select import_constituency_units($1::jsonb,$2::jsonb)", [JSON.stringify(src), items])).toMatchObject({ ok: false, code: "42501" });
    await actAsOwner(c);
    const admin = await createUser(c, "admin"); await actAs(c, admin);
    const { reviewed_by: _r, ...noReviewer } = src; void _r;
    expect(await attempt(c, "select import_constituency_units($1::jsonb,$2::jsonb)", [JSON.stringify(noReviewer), items])).toMatchObject({ ok: false, code: "JK002" });
  })));
  it("links units, is repeatable, audited with the reviewer, and stops on an unknown code", () => withClient((c) => tx(c, async () => {
    const t = await tree(c); const A = await createConstituency(c);
    const key = await scalar<string>(c, "select key from constituencies where id=$1", [A]);
    const admin = await createUser(c, "admin"); await actAs(c, admin);
    const ok = JSON.stringify([{ constituency_key: key, unit_codes: [t.up1.code, t.up2.code] }]);
    expect(await attempt(c, "select import_constituency_units($1::jsonb,$2::jsonb)", [JSON.stringify(src), ok])).toMatchObject({ ok: true });
    expect(await attempt(c, "select import_constituency_units($1::jsonb,$2::jsonb)", [JSON.stringify(src), ok])).toMatchObject({ ok: true });
    await actAsOwner(c);
    expect(await scalar(c, "select count(*)::int from constituency_units where constituency_id=$1", [A])).toBe(2);
    expect(await scalar(c, "select count(*)::int from audit_logs where action='constituency_units.import' and metadata ->> 'reviewed_by' = 'Second Person'")).toBeGreaterThanOrEqual(1);
    await actAs(c, admin);
    const bad = JSON.stringify([{ constituency_key: key, unit_codes: ["no-such-unit"] }]);
    expect(await attempt(c, "select import_constituency_units($1::jsonb,$2::jsonb)", [JSON.stringify(src), bad])).toMatchObject({ ok: false, code: "JK002" });
  })));
});

describe("public_area_coverage", () => {
  it("shows honestly which seats have units, and is readable by the public", () => withClient((c) => tx(c, async () => {
    const t = await tree(c);
    const A = await createConstituency(c), B = await createConstituency(c);
    await link(c, A, t.up1.id);
    await c.query("set local role anon");
    const rows = (await c.query("select units_loaded, units_linked from public_area_coverage where is_demo")).rows;
    expect(rows.some((r) => r.units_loaded === true && r.units_linked === 1)).toBe(true);
    expect(rows.some((r) => r.units_loaded === false)).toBe(true);
    void B;
  })));
});
