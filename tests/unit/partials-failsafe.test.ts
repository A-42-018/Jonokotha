import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// d-dups and d-briefs: with the key or the switch absent they must fail clearly and safely, and never make a paid call.
const anthropicCalled = vi.fn();
vi.mock("@/lib/anthropic", () => ({ anthropic: () => { anthropicCalled(); throw new Error("a model call was attempted"); } }));
vi.mock("@/lib/ai/log", () => ({ logAiRun: vi.fn(async () => "run1") }));
let svc: unknown = null;
vi.mock("@/lib/supabase/service", () => ({ serviceClient: () => svc }));

import { duplicateMode, indexIssue, suggestDuplicates } from "@/lib/ai/duplicates";
import { runWeeklyBriefs } from "@/lib/briefs";

const fetchSpy = vi.fn(async () => { throw new Error("network call attempted"); });
beforeEach(() => {
  for (const k of ["EMBEDDINGS_BASE_URL", "EMBEDDINGS_API_KEY", "ANTHROPIC_API_KEY", "AI_PROVIDER", "OLLAMA_BASE_URL", "LOCAL_AI_BASE_URL"]) vi.stubEnv(k, "");
  fetchSpy.mockClear(); anthropicCalled.mockClear(); vi.stubGlobal("fetch", fetchSpy); svc = null;
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("duplicate finder without its key or service", () => {
  it("falls back to the labelled word-overlap baseline and makes no network call", async () => {
    expect(duplicateMode()).toBe("baseline");
    expect(await indexIssue("any-id")).toBe("skipped");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("answers 'not available' with no suggestions, and does not throw, when the server has no service key", async () => {
    const out = await suggestDuplicates({} as never, "i1");
    expect(out).toEqual({ available: false, mode: "baseline", candidates: [] });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("switches to model mode only when both embeddings settings exist", () => {
    vi.stubEnv("EMBEDDINGS_BASE_URL", "http://127.0.0.1:9");
    expect(duplicateMode()).toBe("baseline");
    vi.stubEnv("EMBEDDINGS_API_KEY", "test-only");
    expect(duplicateMode()).toBe("embeddings");
  });
});

describe("weekly briefs without a model key", () => {
  const rows = [{ id: "b1", constituency_key: "c1", payload: { total: 12 } }, { id: "b2", constituency_key: "c2", payload: { total: 7 } }];
  it("keeps the counts-only drafts, drafts no prose, calls no model and sets nothing", async () => {
    const calls: string[] = [];
    const sb = { rpc: async (n: string) => { calls.push(n); return { data: n === "generate_weekly_briefs" ? rows : null, error: null }; } };
    const r = await runWeeklyBriefs(sb as never);
    expect(r).toEqual({ created: 2, drafted: 0 });
    expect(calls).toEqual(["generate_weekly_briefs"]);
    expect(anthropicCalled).not.toHaveBeenCalled(); expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("throws when the database function is missing, so the job fails, retries and shows as a dead letter", async () => {
    const sb = { rpc: async () => ({ data: null, error: { code: "PGRST202", message: "function not found" } }) };
    await expect(runWeeklyBriefs(sb as never)).rejects.toMatchObject({ code: "PGRST202" });
  });
});
