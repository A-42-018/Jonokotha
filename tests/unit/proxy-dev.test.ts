import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";

afterEach(() => vi.unstubAllEnvs());

describe("review pages under /dev (B9)", () => {
  it("answer a real 404 in production, before any page renders", async () => {
    vi.stubEnv("NODE_ENV", "production");
    for (const path of ["/dev/ui", "/dev/my-reports", "/dev/office-actions", "/dev/video-spike", "/dev/screens/report", "/dev"]) {
      const res = await proxy(new NextRequest(`http://localhost${path}`));
      expect(res.status, path).toBe(404);
    }
  });
  it("a path that only starts with the letters dev is not touched", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-anon-key");
    const res = await proxy(new NextRequest("http://localhost/developers"));
    expect(res.status).toBe(200);
  });
});
