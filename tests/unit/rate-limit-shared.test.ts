import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimits } from "@/lib/rate-limit";
import { resetSharedPause, sharedRateLimit } from "@/lib/rate-limit-shared";

let answer: () => Promise<unknown>;
const rpc = vi.fn<(fn: string, args: Record<string, unknown>) => { abortSignal: () => Promise<unknown> }>(() => ({ abortSignal: () => answer() }));
vi.mock("@/lib/supabase/service", () => ({ serviceClient: () => ({ rpc }) }));

beforeEach(() => {
  resetRateLimits(); resetSharedPause(); rpc.mockClear();
  vi.stubEnv("RATE_LIMIT_STORE", "database");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-only-key");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  answer = async () => ({ data: { allowed: true, retry_after: 30 }, error: null });
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("shared per-address limit (SEC-1)", () => {
  it("does not touch the database unless it is switched on", async () => {
    vi.stubEnv("RATE_LIMIT_STORE", "");
    expect((await sharedRateLimit("GET /api/v1/cases", "203.0.113.7", 5)).ok).toBe(true);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("refuses when the shared count is over, and never sends the address itself", async () => {
    answer = async () => ({ data: { allowed: false, retry_after: 42 }, error: null });
    expect(await sharedRateLimit("GET /api/v1/cases/{id}", "203.0.113.7", 5)).toEqual({ ok: false, retryAfterSec: 42 });
    const [fn, args] = rpc.mock.calls[0];
    expect(fn).toBe("consume_ip_rate_limit");
    expect(args).toMatchObject({ p_scope: "get:api:v1:cases:id", p_limit: 5, p_window_seconds: 60 });
    expect(args.p_key_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(args)).not.toContain("203.0.113.7");
  });
  it("refuses from memory without asking the database once this instance is over", async () => {
    for (let i = 0; i < 2; i++) await sharedRateLimit("x", "a", 2);
    rpc.mockClear();
    expect((await sharedRateLimit("x", "a", 2)).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("keeps serving when the database cannot answer, and leaves it alone for a minute", async () => {
    answer = async () => ({ data: null, error: { code: "PGRST202" } });
    expect((await sharedRateLimit("x", "a", 50, 60_000, 1_000)).ok).toBe(true);
    expect((await sharedRateLimit("x", "a", 50, 60_000, 2_000)).ok).toBe(true);
    expect(rpc).toHaveBeenCalledTimes(1);
    answer = async () => { throw new Error("timeout"); };
    expect((await sharedRateLimit("x", "a", 50, 60_000, 62_000)).ok).toBe(true);
    expect(rpc).toHaveBeenCalledTimes(2);
  });
});
