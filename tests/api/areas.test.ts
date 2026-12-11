// NT-A1 (migration 0301). WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:api).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as listAreas } from "../../src/app/api/v1/areas/route";
import { GET as areaConstituencies } from "../../src/app/api/v1/areas/[id]/constituencies/route";
import { POST as importUnits } from "../../src/app/api/v1/admin/constituency-units/import/route";
import { admin, as, call, cleanup, env, makeConstituency, makeUser, type TestUser } from "./harness";

let A: { id: string; key: string }, B: { id: string; key: string };
let adminU: TestUser, citizen: TestUser;
const stamp = Date.now().toString(36);
const codes = { div: `td${stamp}`, dis: `ts${stamp}`, up1: `ta${stamp}`, up2: `tb${stamp}`, un1: `tc${stamp}` };
const unitIds: string[] = [];

async function putUnit(level: string, code: string, name: string, parent: string | null) {
  const { data } = await admin.from("admin_units").insert({ level, code, name_bn: `${name}-bn`, name_en: name, parent_id: parent }).select("id").single().throwOnError();
  unitIds.push(data!.id);
  return data!.id as string;
}

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon;
  A = await makeConstituency(); B = await makeConstituency();
  adminU = await makeUser("admin"); citizen = await makeUser("citizen");
  const div = await putUnit("division", codes.div, "Testdiv", null);
  const dis = await putUnit("district", codes.dis, `Testpur${stamp}`, div);
  const up1 = await putUnit("upazila", codes.up1, "Alpha", dis);
  await putUnit("upazila", codes.up2, "Beta", dis);
  await putUnit("union", codes.un1, "Gamma", up1);
  await admin.from("constituency_units").insert({ constituency_id: A.id, unit_id: up1 }).throwOnError();
});
afterAll(async () => {
  as(null);
  await admin.from("constituency_units").delete().in("unit_id", unitIds);
  for (const id of [...unitIds].reverse()) await admin.from("admin_units").delete().eq("id", id);
  await cleanup([A.id, B.id]);
});

describe("GET /areas", () => {
  it("is public, lists districts at the top and children below, and is cached for a day", async () => {
    as(null);
    const top = await call(listAreas, "GET", "/api/v1/areas");
    expect(top.status).toBe(200);
    expect(top.json.data.level).toBe("district");
    expect(top.json.data.areas.map((a: { id: string }) => a.id)).toContain(codes.dis);
    expect(top.headers.get("cache-control")).toContain("s-maxage=86400");
    const kids = await call(listAreas, "GET", `/api/v1/areas?parent=${codes.dis}`);
    expect(kids.json.data).toMatchObject({ level: "upazila", label_en: "Upazila" });
    expect(kids.json.data.areas.map((a: { name_en: string }) => a.name_en)).toEqual(["Alpha", "Beta"]);
  });
  it("answers an unknown parent with an empty list and refuses a malformed one", async () => {
    as(null);
    const none = await call(listAreas, "GET", "/api/v1/areas?parent=no-such-area");
    expect(none.status).toBe(200);
    expect(none.json.data.areas).toEqual([]);
    expect((await call(listAreas, "GET", "/api/v1/areas?parent=bad%20code!")).status).toBe(422);
  });
});

describe("GET /areas/{id}/constituencies", () => {
  it("a union inside a covered upazila has one certain match", async () => {
    as(null);
    const r = await call(areaConstituencies, "GET", `/api/v1/areas/${codes.un1}/constituencies`, { params: { id: codes.un1 } });
    expect(r.status).toBe(200);
    expect(r.json.data.matches).toHaveLength(1);
    expect(r.json.data.matches[0]).toMatchObject({ constituency: { key: A.key }, certain: true, relation: "covering" });
    expect(r.json.data.needs_manual_choice).toBe(false);
    expect(r.headers.get("cache-control")).toContain("s-maxage=86400");
  });
  it("an unknown area asks for a manual choice and a malformed id is a 404", async () => {
    as(null);
    const r = await call(areaConstituencies, "GET", "/api/v1/areas/none/constituencies", { params: { id: "none" } });
    expect(r.json.data).toEqual({ matches: [], needs_manual_choice: true });
    expect((await call(areaConstituencies, "GET", "/api/v1/areas/bad/constituencies", { params: { id: "bad id!" } })).status).toBe(404);
  });
  it("a second seat over the same unit makes the match uncertain", async () => {
    as(null);
    const up1 = unitIds[2];
    await admin.from("constituency_units").insert({ constituency_id: B.id, unit_id: up1 }).throwOnError();
    const r = await call(areaConstituencies, "GET", `/api/v1/areas/${codes.un1}/constituencies`, { params: { id: codes.un1 } });
    expect(r.json.data.matches).toHaveLength(2);
    expect(r.json.data.needs_manual_choice).toBe(true);
    await admin.from("constituency_units").delete().eq("constituency_id", B.id);
  });
});

describe("POST /admin/constituency-units/import", () => {
  const source = { name: "Delimitation gazette (test)", url: "https://example.test/gazette", license: "public record", fetched_at: "2026-12-09", reviewed_by: "Second Person" };
  it("is admin only", async () => {
    as(citizen);
    const r = await call(importUnits, "POST", "/api/v1/admin/constituency-units/import", { body: { source, items: [{ constituency_key: B.key, unit_codes: [codes.up2] }] } });
    expect(r.status).toBe(403);
  });
  it("needs the second reviewer, links units, and stops on an unknown unit code", async () => {
    as(adminU);
    const { reviewed_by: _r, ...noReviewer } = source; void _r;
    expect((await call(importUnits, "POST", "/api/v1/admin/constituency-units/import", { body: { source: noReviewer, items: [{ constituency_key: B.key, unit_codes: [codes.up2] }] } })).status).toBe(422);
    const ok = await call(importUnits, "POST", "/api/v1/admin/constituency-units/import", { body: { source, items: [{ constituency_key: B.key, unit_codes: [codes.up2] }] } });
    expect(ok.status).toBe(201);
    expect(ok.json.data.links_added).toBe(1);
    const bad = await call(importUnits, "POST", "/api/v1/admin/constituency-units/import", { body: { source, items: [{ constituency_key: B.key, unit_codes: ["no-such-unit"] }] } });
    expect(bad.status).toBe(422);
  });
});
