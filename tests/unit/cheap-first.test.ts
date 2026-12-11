import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.fn();
vi.mock("@/lib/anthropic", () => ({ anthropic: () => ({ messages: { create } }) }));
vi.mock("@/lib/ai/log", () => ({ logAiRun: async () => "run" }));

import { draftFromText } from "@/lib/intake";

const answer = (category: string) => ({ content: [{ type: "tool_use", name: "submit_draft", input: { title: "Broken road", category, description: "The road is broken.", area: "" } }], stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } });
const models = () => create.mock.calls.map((c) => c[0].model);
const TEXT = "The road in front of the school is broken"; // the word rules say: roads

beforeEach(() => { create.mockReset(); process.env.ANTHROPIC_API_KEY = "test-key"; process.env.ANTHROPIC_MODEL = "big"; process.env.AI_CHEAP_MODEL = "small"; });
afterEach(() => { delete process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_MODEL; delete process.env.AI_CHEAP_MODEL; delete process.env.AI_PROVIDER; delete process.env.OLLAMA_BASE_URL; });

describe("cheap-model routing", () => {
  it("is off unless AI_CHEAP_MODEL is set", async () => {
    delete process.env.AI_CHEAP_MODEL;
    create.mockResolvedValue(answer("roads"));
    await draftFromText(TEXT);
    expect(models()).toEqual(["big"]);
  });

  it("keeps the small model's draft when it agrees with the word rules", async () => {
    create.mockResolvedValue(answer("roads"));
    const r = await draftFromText(TEXT);
    expect(models()).toEqual(["small"]);
    expect(r).toMatchObject({ source: "ai", draft: { category: "roads" } });
  });

  it("asks the usual model when they disagree, and uses its answer", async () => {
    create.mockResolvedValueOnce(answer("water")).mockResolvedValueOnce(answer("education"));
    const r = await draftFromText(TEXT);
    expect(models()).toEqual(["small", "big"]);
    expect(r.draft.category).toBe("education");
  });

  it("asks the usual model when the small one fails", async () => {
    create.mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(answer("roads"));
    const r = await draftFromText(TEXT);
    expect(models()).toEqual(["small", "big"]);
    expect(r.source).toBe("ai");
  });

  it("keeps the small model's draft if the usual model then fails", async () => {
    create.mockResolvedValueOnce(answer("water")).mockRejectedValueOnce(new Error("down"));
    const r = await draftFromText(TEXT);
    expect(r).toMatchObject({ source: "ai", draft: { category: "water" } });
  });

  it("falls back to the word rules when both fail", async () => {
    create.mockRejectedValue(new Error("down"));
    const r = await draftFromText(TEXT);
    expect(r).toMatchObject({ source: "fallback", draft: { category: "roads" } });
  });
});
