// NT-C1 (migration 0305). WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:api).
// Who may reach the preview, run-now and registration routes. No outside page is requested: every call here is refused before a fetch, and the source's
// address is an invented one. All bodies and links are invented test data.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as list, POST as register } from "../../src/app/api/v1/admin/ingestion/sources/route";
import { POST as preview } from "../../src/app/api/v1/admin/ingestion/sources/[key]/preview/route";
import { POST as runNow } from "../../src/app/api/v1/admin/ingestion/sources/[key]/run/route";
import { admin, as, call, cleanup, env, makeUser, type TestUser } from "./harness";

let admin1: TestUser, citizen: TestUser, moderator: TestUser, staff: TestUser;
const stamp = Date.now().toString(36);
const slug = `t-ntcol-${stamp}`, suffix = `t-col-${stamp}.example.test`, key = `t-col-${stamp}`;

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon;
  admin1 = await makeUser("admin"); citizen = await makeUser("citizen"); moderator = await makeUser("moderator"); staff = await makeUser("staff");
  await admin.from("gov_bodies").insert({
    slug, kind: "department", level: "national", name_bn: "বিভাগ", name_en: `Department ${stamp}`, status: "verified",
    verified_by: admin1.id, verified_at: new Date().toISOString(), source_url: "https://example.test/list", source_checked_at: "2026-12-01",
  }).throwOnError();
  await admin.from("gov_source_domains").insert({ suffix, reason: "invented test domain for this run" }).throwOnError();
});
afterAll(async () => {
  as(null);
  await admin.from("ingestion_sources").delete().eq("key", key);
  await admin.from("gov_bodies").delete().eq("slug", slug);
  await admin.from("gov_source_domains").delete().eq("suffix", suffix);
  await cleanup();
});

const path = (extra = "") => `/api/v1/admin/ingestion/sources${extra}`;
const body = { key, name: "Sample source", kind: "gov_notices", url: `https://${suffix}/feed`, license: "invented licence", parser: "rss", issuer: slug };

describe("collector sources", () => {
  it("an administrator registers one; it starts off and unchecked", async () => {
    as(admin1);
    expect((await call(register, "POST", path(), { body })).status).toBeLessThan(300);
    const rows = (await call(list, "GET", path())).json.data as { key: string; enabled: boolean; license_ok: boolean; issuer: string; id?: string }[];
    const row = rows.find((r) => r.key === key)!;
    expect(row).toMatchObject({ enabled: false, license_ok: false, issuer: slug });
    expect(row.id).toBeUndefined();
  });
  it("preview and run-now are for administrators only", async () => {
    for (const [handler, what] of [[preview, "preview"], [runNow, "run"]] as const) {
      as(null);
      expect((await call(handler, "POST", path(`/${key}/${what}`), { body: {}, params: { key } })).status).toBe(401);
      for (const u of [citizen, staff, moderator]) {
        as(u);
        expect((await call(handler, "POST", path(`/${key}/${what}`), { body: {}, params: { key } })).status, `${what} ${u.role}`).toBe(403);
      }
    }
  });
  it("an address that is not official is refused at registration, and an unknown source cannot be previewed", async () => {
    as(admin1);
    expect((await call(register, "POST", path(), { body: { ...body, key: `${key}-x`, url: "https://evil.invalid/x" } })).status).toBe(422);
    expect((await call(preview, "POST", path("/no-such-source/preview"), { body: {}, params: { key: "no-such-source" } })).status).toBe(404);
  });
});
