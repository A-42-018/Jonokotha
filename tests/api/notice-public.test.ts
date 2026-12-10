// NT-N2 (migration 0307). WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:api).
// Filters, paging, cache headers and well-formed feeds of the public routes. All bodies, links and notices are invented test data.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as list } from "../../src/app/api/v1/notices/route";
import { GET as detail } from "../../src/app/api/v1/notices/[ref]/route";
import { GET as feed } from "../../src/app/api/v1/notices/feed/route";
import { GET as board } from "../../src/app/api/v1/board/[constituency]/route";
import { GET as bodyFeed } from "../../src/app/api/v1/gov/bodies/[slug]/feed/route";
import { GET as mine } from "../../src/app/api/v1/me/notice-feed/route";
import { admin, as, call, cleanup, env, makeUser, type TestUser } from "./harness";

let admin1: TestUser, citizen: TestUser, bodyId: string, wasOn: boolean, seat: { id: string; key: string };
const stamp = Date.now().toString(36);
const slug = `t-ntpub-${stamp}`;
const refs: string[] = [];

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon;
  admin1 = await makeUser("admin"); citizen = await makeUser("citizen");
  // The board route accepts only real-shaped area keys (bd-001, demo-1), so the test area needs one.
  const area = await admin.from("constituencies").insert({ key: `demo-${900 + Math.floor(Math.random() * 100)}`, name_bn: "পরীক্ষা এলাকা", name_en: "Test area", is_demo: true }).select("id,key").single().throwOnError();
  seat = area.data!;
  const { data } = await admin.from("gov_bodies").insert({
    slug, kind: "department", level: "national", name_bn: "বিভাগ", name_en: `Department ${stamp}`, status: "verified",
    verified_by: admin1.id, verified_at: new Date().toISOString(), source_url: "https://example.test/list", source_checked_at: "2026-12-01",
  }).select("id").single().throwOnError();
  bodyId = data!.id;
  for (let i = 0; i < 3; i++) {
    const made = await admin.from("notices").insert({
      origin: "admin", status: "published", issuer_body_id: bodyId, kind: i === 0 ? "tender" : "notice", title_bn: `পরীক্ষার নোটিশ ${i}`, summary_bn: "এটি কেবল পরীক্ষার জন্য লেখা।",
      source_url: `https://example.test/${stamp}/${i}`, published_at: new Date(Date.now() - i * 60_000).toISOString(), approved_by: admin1.id,
    }).select("ref").single().throwOnError();
    refs.push(made.data!.ref);
  }
  const f = await admin.from("feature_flags").select("enabled").eq("key", "gov_notices").single().throwOnError();
  wasOn = f.data!.enabled;
  await admin.from("feature_flags").update({ enabled: true }).eq("key", "gov_notices").throwOnError();
});
afterAll(async () => {
  as(null);
  await admin.from("notices").delete().eq("issuer_body_id", bodyId);
  await admin.from("gov_bodies").delete().eq("id", bodyId);
  await admin.from("feature_flags").update({ enabled: wasOn }).eq("key", "gov_notices");
  await cleanup([seat.id]);
});

describe("public notice routes", () => {
  it("filter and page; the answer may be cached by a shared cache", async () => {
    as(null);
    const first = await call(list, "GET", `/api/v1/notices?body=${slug}&limit=2`);
    expect(first.status).toBe(200);
    expect(first.headers.get("cache-control")).toContain("s-maxage=300");
    expect(first.json.data.map((r: { ref: string }) => r.ref)).toEqual(refs.slice(0, 2));
    const second = await call(list, "GET", `/api/v1/notices?body=${slug}&limit=2&cursor=${first.json.page.next_cursor}`);
    expect(second.json.data.map((r: { ref: string }) => r.ref)).toEqual(refs.slice(2));
    expect((await call(list, "GET", `/api/v1/notices?body=${slug}&kind=tender`)).json.data).toHaveLength(1);
    expect((await call(list, "GET", "/api/v1/notices?kind=gossip")).status).toBe(422);
  });
  it("one notice, and 404 for one that does not exist", async () => {
    expect((await call(detail, "GET", `/api/v1/notices/${refs[0]}`, { params: { ref: refs[0] } })).json.data.notice.ref).toBe(refs[0]);
    expect((await call(detail, "GET", "/api/v1/notices/NT-2000-1", { params: { ref: "NT-2000-1" } })).status).toBe(404);
  });
  it("feeds are XML with their own type; the body feed also answers JSON", async () => {
    for (const format of ["atom", "rss"]) {
      const res = await feed(new Request(`http://localhost/api/v1/notices/feed?format=${format}&body=${slug}`));
      expect(res.headers.get("content-type")).toContain(`application/${format}+xml`);
      expect(res.headers.get("cache-control")).toContain("max-age=900");
      const doc = await res.text();
      expect(doc).toContain(refs[0]);
    }
    const json = await call(bodyFeed, "GET", `/api/v1/gov/bodies/${slug}/feed`, { params: { slug } });
    expect(json.json.data).toHaveLength(3);
  });
  it("the board of an area; the personal list needs a sign-in", async () => {
    const out = await call(board, "GET", `/api/v1/board/${seat.key}?kinds=tender`, { params: { constituency: seat.key } });
    expect(out.status).toBe(200);
    expect(out.json.data.map((r: { ref: string }) => r.ref)).toContain(refs[0]);
    expect((await call(mine, "GET", "/api/v1/me/notice-feed")).status).toBe(401);
    as(citizen);
    expect((await call(mine, "GET", "/api/v1/me/notice-feed")).status).toBe(200);
  });
});
