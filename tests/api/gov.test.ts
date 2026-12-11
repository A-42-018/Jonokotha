// NT-G1 (migration 0302). WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:api).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as listBodies } from "../../src/app/api/v1/gov/bodies/route";
import { GET as getBody } from "../../src/app/api/v1/gov/bodies/[slug]/route";
import { GET as listHolders } from "../../src/app/api/v1/gov/office-holders/route";
import { GET as getHolder } from "../../src/app/api/v1/gov/office-holders/[id]/route";
import { GET as adminBodies, POST as saveBody } from "../../src/app/api/v1/admin/gov/bodies/route";
import { POST as verifyBody } from "../../src/app/api/v1/admin/gov/bodies/[slug]/verify/route";
import { POST as importBodies } from "../../src/app/api/v1/admin/gov/import/route";
import { GET as adminHolders, POST as saveHolder } from "../../src/app/api/v1/admin/gov/office-holders/route";
import { POST as holderAction } from "../../src/app/api/v1/admin/gov/office-holders/[id]/[action]/route";
import { GET as categoryMap, POST as setCategory } from "../../src/app/api/v1/admin/gov/category-map/route";
import { POST as linkAgency } from "../../src/app/api/v1/admin/gov/agency-link/route";
import { clearFlagCache } from "../../src/lib/capabilities";
import { admin, as, call, cleanup, env, makeUser, type TestUser } from "./harness";

let admin1: TestUser, admin2: TestUser, moderator: TestUser, citizen: TestUser;
const stamp = Date.now().toString(36);
const slugs = { min: `t-min-${stamp}`, dept: `t-dept-${stamp}`, draft: `t-draft-${stamp}` };
const body = (slug: string, extra: Record<string, unknown> = {}) => ({ slug, kind: "ministry", level: "national", name_bn: "মন্ত্রণালয়", name_en: `Ministry ${slug}`, source_url: "https://example.test/list", source_checked_at: "2026-12-01", ...extra });
let holderId: string;

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon;
  admin1 = await makeUser("admin"); admin2 = await makeUser("admin"); moderator = await makeUser("moderator"); citizen = await makeUser("citizen");
  await admin.from("feature_flags").update({ enabled: false }).eq("key", "gov_directory"); clearFlagCache();
});
afterAll(async () => {
  as(null);
  await admin.from("feature_flags").update({ enabled: false }).eq("key", "gov_directory"); clearFlagCache();
  await admin.from("category_gov_bodies").delete().in("gov_body_id", (await admin.from("gov_bodies").select("id").like("slug", `%${stamp}`)).data?.map((r) => r.id) ?? []);
  await admin.from("gov_office_holders").delete().in("gov_body_id", (await admin.from("gov_bodies").select("id").like("slug", `%${stamp}`)).data?.map((r) => r.id) ?? []);
  await admin.from("gov_bodies").delete().eq("slug", slugs.dept);
  await admin.from("gov_bodies").delete().like("slug", `%${stamp}`);
  await cleanup();
});

describe("the public directory is off until the flag is switched on", () => {
  it("answers 404 feature_disabled on every public route", async () => {
    as(null);
    for (const r of [await call(listBodies, "GET", "/api/v1/gov/bodies"), await call(getBody, "GET", "/api/v1/gov/bodies/x", { params: { slug: "x" } }),
      await call(listHolders, "GET", "/api/v1/gov/office-holders"), await call(getHolder, "GET", "/api/v1/gov/office-holders/x", { params: { id: "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c1111" } })]) {
      expect(r.status).toBe(404);
      expect(r.json.code).toBe("feature_disabled");
    }
  });
});

describe("admin: bodies and the two-person rule", () => {
  it("only an administrator creates a body; it starts as a draft", async () => {
    as(citizen); expect((await call(saveBody, "POST", "/api/v1/admin/gov/bodies", { body: body(slugs.min) })).status).toBe(403);
    as(moderator); expect((await call(saveBody, "POST", "/api/v1/admin/gov/bodies", { body: body(slugs.min) })).status).toBe(403);
    as(admin1);
    const r = await call(saveBody, "POST", "/api/v1/admin/gov/bodies", { body: body(slugs.min) });
    expect(r.status).toBe(201);
    expect(r.json.data).toMatchObject({ slug: slugs.min, action: "created", status: "draft" });
    expect((await call(saveBody, "POST", "/api/v1/admin/gov/bodies", { body: { ...body(slugs.min), status: "verified" } })).status).toBe(422);
  });
  it("the creator cannot verify; a different administrator can; the list marks drafts created by me", async () => {
    as(admin1);
    const mine = await call(adminBodies, "GET", `/api/v1/admin/gov/bodies?status=draft&q=${slugs.min}`);
    expect(mine.json.data.find((b: { slug: string }) => b.slug === slugs.min)).toMatchObject({ created_by_me: true });
    const self = await call(verifyBody, "POST", `/api/v1/admin/gov/bodies/${slugs.min}/verify`, { params: { slug: slugs.min }, body: { decision: "verify" } });
    expect(self.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(self.json)).toMatch(/self_verification/);
    as(admin2);
    expect((await call(verifyBody, "POST", `/api/v1/admin/gov/bodies/${slugs.min}/verify`, { params: { slug: slugs.min }, body: { decision: "verify" } })).status).toBe(200);
    as(citizen);
    expect((await call(adminBodies, "GET", "/api/v1/admin/gov/bodies")).status).toBe(403);
  });
  it("a sourced import creates drafts, parent first; an unknown parent stops it", async () => {
    as(admin1);
    const source = { name: "Official list (test)", url: "https://example.test/list", license: "public record", fetched_at: "2026-12-01" };
    const bad = await call(importBodies, "POST", "/api/v1/admin/gov/import", { body: { source, items: [body(slugs.draft, { parent_slug: "no-such-parent" })] } });
    expect(bad.status).toBe(422);
    const ok = await call(importBodies, "POST", "/api/v1/admin/gov/import", { body: { source, items: [body(slugs.draft), body(slugs.dept, { kind: "department", parent_slug: slugs.draft })] } });
    expect(ok.status).toBe(201);
    expect(ok.json.data.created).toBe(2);
    as(citizen);
    expect((await call(importBodies, "POST", "/api/v1/admin/gov/import", { body: { source, items: [body(slugs.draft)] } })).status).toBe(403);
  });
});

describe("admin: office holders", () => {
  const holder = (extra: Record<string, unknown> = {}) => ({ body_slug: slugs.min, name_bn: "নাম", name_en: "Test Person", title: "minister", term_start: "2026-01-01", source_url: "https://example.test/person", source_checked_at: "2026-12-01", ...extra });
  it("a holder needs one https source and a check date; there is no photo field", async () => {
    as(admin1);
    expect((await call(saveHolder, "POST", "/api/v1/admin/gov/office-holders", { body: holder({ source_url: "http://example.test" }) })).status).toBe(422);
    expect((await call(saveHolder, "POST", "/api/v1/admin/gov/office-holders", { body: holder({ photo_url: "https://example.test/p.jpg" }) })).status).toBe(422);
    const r = await call(saveHolder, "POST", "/api/v1/admin/gov/office-holders", { body: holder() });
    expect(r.status).toBe(201);
    holderId = r.json.data.id;
  });
  it("the creator cannot publish (self_review); a different person can", async () => {
    as(admin1);
    const self = await call(holderAction, "POST", `/api/v1/admin/gov/office-holders/${holderId}/publish`, { params: { id: holderId, action: "publish" } });
    expect(self.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(self.json)).toMatch(/self_review/);
    as(admin2);
    expect((await call(holderAction, "POST", `/api/v1/admin/gov/office-holders/${holderId}/publish`, { params: { id: holderId, action: "publish" } })).status).toBe(200);
    const list = await call(adminHolders, "GET", `/api/v1/admin/gov/office-holders?status=published&body=${slugs.min}`);
    expect(list.json.data.map((h: { id: string }) => h.id)).toContain(holderId);
  });
  it("is public once the flag is on: verified body, current holder, and nothing from drafts", async () => {
    await admin.from("feature_flags").update({ enabled: true }).eq("key", "gov_directory"); clearFlagCache();
    as(null);
    const b = await call(getBody, "GET", `/api/v1/gov/bodies/${slugs.min}`, { params: { slug: slugs.min } });
    expect(b.status).toBe(200);
    expect(b.json.data.office_holders.current.map((h: { id: string }) => h.id)).toContain(holderId);
    expect(b.headers.get("cache-control")).toContain("s-maxage=300");
    expect((await call(getBody, "GET", `/api/v1/gov/bodies/${slugs.draft}`, { params: { slug: slugs.draft } })).status).toBe(404);
    const list = await call(listBodies, "GET", `/api/v1/gov/bodies?q=${slugs.min}`);
    expect(list.json.data.map((x: { slug: string }) => x.slug)).toEqual([slugs.min]);
    const one = await call(getHolder, "GET", `/api/v1/gov/office-holders/${holderId}`, { params: { id: holderId } });
    expect(one.json.data).toMatchObject({ body_slug: slugs.min, status: "published" });
    expect(Object.keys(one.json.data)).not.toContain("created_by");
  });
  it("end of term keeps the person as a past holder; withdraw hides the record", async () => {
    as(admin2);
    expect((await call(holderAction, "POST", `/api/v1/admin/gov/office-holders/${holderId}/end`, { params: { id: holderId, action: "end" }, body: { term_end: "2026-06-30" } })).status).toBe(200);
    as(null);
    const b = await call(getBody, "GET", `/api/v1/gov/bodies/${slugs.min}`, { params: { slug: slugs.min } });
    expect(b.json.data.office_holders.past.map((h: { id: string }) => h.id)).toContain(holderId);
    expect((await call(listHolders, "GET", `/api/v1/gov/office-holders?body=${slugs.min}&current=1`)).json.data).toEqual([]);
    as(admin2);
    expect((await call(holderAction, "POST", `/api/v1/admin/gov/office-holders/${holderId}/withdraw`, { params: { id: holderId, action: "withdraw" }, body: { reason: "no" } })).status).toBe(422);
    expect((await call(holderAction, "POST", `/api/v1/admin/gov/office-holders/${holderId}/withdraw`, { params: { id: holderId, action: "withdraw" }, body: { reason: "the source was misread" } })).status).toBe(200);
    as(null);
    expect((await call(getHolder, "GET", `/api/v1/gov/office-holders/${holderId}`, { params: { id: holderId } })).status).toBe(404);
  });
});

describe("admin: category map and agency link", () => {
  it("sets and removes a category entry (admin only) and lists the map", async () => {
    as(moderator);
    expect((await call(setCategory, "POST", "/api/v1/admin/gov/category-map", { body: { category: "roads", body_slug: slugs.min } })).status).toBe(403);
    as(admin1);
    expect((await call(setCategory, "POST", "/api/v1/admin/gov/category-map", { body: { category: "roads", body_slug: slugs.min, basis: "primary" } })).status).toBe(200);
    const m = await call(categoryMap, "GET", "/api/v1/admin/gov/category-map");
    expect(m.json.data.map.some((e: { category: string; body: { slug: string } }) => e.category === "roads" && e.body.slug === slugs.min)).toBe(true);
    expect((await call(setCategory, "POST", "/api/v1/admin/gov/category-map", { body: { category: "roads", body_slug: slugs.min, remove: true } })).status).toBe(200);
  });
  it("links an agency to a body and unlinks it", async () => {
    const key = `t-ag-${stamp}`;
    await admin.from("agencies").insert({ key, name_bn: "এ", name_en: "A", categories: [], source: "test" }).throwOnError();
    as(admin1);
    expect((await call(linkAgency, "POST", "/api/v1/admin/gov/agency-link", { body: { agency: key, body_slug: slugs.min } })).status).toBe(200);
    const { data } = await admin.from("agencies").select("gov_body_id").eq("key", key).single();
    expect(data?.gov_body_id).not.toBeNull();
    expect((await call(linkAgency, "POST", "/api/v1/admin/gov/agency-link", { body: { agency: key, body_slug: null } })).status).toBe(200);
    expect((await call(linkAgency, "POST", "/api/v1/admin/gov/agency-link", { body: { agency: "no-such-agency", body_slug: slugs.min } })).status).toBe(404);
    as(citizen);
    expect((await call(linkAgency, "POST", "/api/v1/admin/gov/agency-link", { body: { agency: key, body_slug: slugs.min } })).status).toBe(403);
    await admin.from("agencies").delete().eq("key", key);
  });
});
