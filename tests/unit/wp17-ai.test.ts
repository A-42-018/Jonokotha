import { afterEach, describe, expect, it, vi } from "vitest";

const runAgent = vi.fn();
vi.mock("@/lib/ai/run", () => ({ runAgent: (o: unknown) => runAgent(o), hashInput: () => "h" }));

import { ideaAssist, ruleQuestions } from "@/lib/ai/idea";
import { runWeeklyBriefs } from "@/lib/briefs";
import { countsLine } from "@/lib/ai-helpers-api";
import { narrativeIsGrounded } from "@/lib/analytics";

afterEach(() => runAgent.mockReset());

describe("idea helper goes through runAgent with a forced tool and a fallback", () => {
  it("passes agent, tool and schema, and returns the model's suggestions marked as ai", async () => {
    runAgent.mockResolvedValue({ ok: true, data: { clearer_title: "x", questions: ["Where?"], encouragement: "" }, runId: "r", latencyMs: 1 });
    const out = await ideaAssist("Better lights", "We need lights near the market", { actorId: "u1", requestId: "q1" });
    const o = runAgent.mock.calls[0][0];
    expect(o.agent).toBe("idea");
    expect(o.tool.name).toBe("submit_suggestions");
    expect(o.schema).toBeDefined();
    expect(o.actorId).toBe("u1");
    expect(out.source).toBe("ai");
  });
  it("falls back to simple rules when the model is not available, and says so", async () => {
    runAgent.mockResolvedValue({ ok: false, reason: "no_key", runId: null });
    const out = await ideaAssist("Park", "A park would be good");
    expect(out.source).toBe("rules");
    expect(out.reason).toBe("no_key");
    expect(out.questions.length).toBeGreaterThan(0);
  });
  it("counts a Bangla digit as a number", () => {
    expect(ruleQuestions("রাস্তা", "২০ মিটার রাস্তা মেরামত করা দরকার।").questions.some((q) => /আনুমানিক/.test(q))).toBe(false);
  });
});

describe("weekly brief keeps only text whose numbers are in the data", () => {
  function fakeSb(payload: Record<string, unknown>) {
    const set = vi.fn(async (_a?: unknown) => ({ error: null }));
    const sb = { rpc: vi.fn(async (fn: string, args?: unknown) => (fn === "generate_weekly_briefs" ? { data: [{ id: "b1", constituency_key: "k", payload }], error: null } : set(args))) };
    return { sb: sb as never, set, calls: () => sb.rpc.mock.calls.map((c) => c[0]) };
  }
  it("rejects a model text with an invented number and does not store it", async () => {
    runAgent.mockResolvedValue({ ok: true, data: { narrative: "This week 31 problems came in and 9 were resolved." }, runId: "r", latencyMs: 1 });
    const f = fakeSb({ received: 24, resolved: 9 });
    const r = await runWeeklyBriefs(f.sb);
    expect(r).toEqual({ created: 1, drafted: 0 });
    expect(f.calls()).not.toContain("set_brief_draft");
  });
  it("stores a model text whose numbers all come from the data, as a draft only", async () => {
    runAgent.mockResolvedValue({ ok: true, data: { narrative: "This week 24 problems came in and 9 were resolved." }, runId: "r", latencyMs: 1 });
    const f = fakeSb({ received: 24, resolved: 9 });
    expect(await runWeeklyBriefs(f.sb)).toEqual({ created: 1, drafted: 1 });
    expect(runAgent.mock.calls[0][0].tool.name).toBe("submit_narrative");
  });
  it("the counts-only line never has a number that is not in the data, and leaves out hidden counts", () => {
    const payload = { received: 24, resolved: null, received_suppressed: false, ideas_awaiting_response: 3, ideas_overdue: 1, commitments_delayed: 0 };
    const line = countsLine(payload);
    expect(narrativeIsGrounded(line, { ...payload, extra: 7 })).toBe(true);
    expect(line).toContain("24");
    expect(line).not.toMatch(/সমাধান/);
    expect(countsLine({ received: null, received_suppressed: true })).toContain("গোপন");
  });
});
