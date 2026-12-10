// NT-M1 (migration 0308). WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:api).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as getStats } from "../../src/app/api/v1/gov/bodies/[slug]/stats/route";
import { clearFlagCache } from "../../src/lib/capabilities";
import { admin, as, call, env } from "./harness";

const flag = async (enabled: boolean) => { await admin.from("feature_flags").update({ enabled }).eq("key", "gov_directory"); clearFlagCache(); };
beforeAll(() => { process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon; as(null); });
afterAll(async () => { await flag(false); });

describe("GET /gov/bodies/{slug}/stats", () => {
  it("answers 404 while the flag is off, 404 for an unknown body and 422 for too many months", async () => {
    await flag(false);
    expect((await call(getStats, "GET", "/gov/bodies/nobody/stats", { params: { slug: "nobody" } })).status).toBe(404);
    await flag(true);
    expect((await call(getStats, "GET", "/gov/bodies/nobody/stats", { params: { slug: "nobody" } })).status).toBe(404);
    expect((await call(getStats, "GET", "/gov/bodies/nobody/stats?months=99", { params: { slug: "nobody" } })).status).toBe(422);
  });
});
