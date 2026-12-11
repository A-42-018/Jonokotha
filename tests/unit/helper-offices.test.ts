import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/run", () => ({ runAgent: vi.fn() }));
import { runAgent } from "@/lib/ai/run";
import { helperAi, leaks } from "@/lib/ai/helper";
import { officeEntry } from "@/lib/helper/offices";
import type { Flags } from "@/lib/helper/navigate";

const flags: Flags = { consultations: false, commitments: false, priorities: false, budget: false, budgeting: false, openData: false, mpRecords: false, rti: false, assisted: false };
const mocked = vi.mocked(runAgent);
const sent = async (question: string) => {
  mocked.mockResolvedValueOnce({ ok: true, data: { text: "ঠিক আছে", known: true, pages: [], follow_ups: [] }, runId: null, latencyMs: 1 } as never);
  await helperAi(question, "en", "/", flags);
  return (mocked.mock.calls.at(-1)![0] as { input: string }).input;
};

beforeEach(() => mocked.mockReset());

describe("the office entry from the knowledge graph", () => {
  it("names the office for a known word, with the word, the check date and the Dhaka limit", () => {
    const e = officeEntry("Who fixes a broken road in front of my house?", "en")!;
    expect(e).toContain("Local Government Engineering Department (LGED)");
    expect(e).toContain('"road"');
    expect(e).toContain("16 November 2026");
    expect(e).toMatch(/Dhaka only/);
  });
  it("speaks Bangla for a Bangla answer", () => {
    const e = officeEntry("বাড়ির সামনের ভাঙা রাস্তা কে ঠিক করবে?", "bn")!;
    expect(e).toContain("এলজিইডি");
    expect(e).toContain("ঢাকা");
  });
  it("offers at most two offices, the one with more matching words first", () => {
    const e = officeEntry("the drain is blocked, there is waterlogging, and also a road and electricity problem", "en")!;
    expect(e.indexOf("Dhaka WASA")).toBeGreaterThan(-1);
    expect(e.match(/→/g)).toHaveLength(2);
  });
  it("adds nothing when no word matches", () => {
    expect(officeEntry("How do I change the language?", "en")).toBeNull();
    expect(officeEntry("আমার পাসওয়ার্ড ভুলে গেছি", "bn")).toBeNull();
  });
  it("never carries a web address or a phone number", () => {
    for (const q of ["road", "drain water", "electricity", "garbage", "school", "রাস্তা পানি বিদ্যুৎ"]) {
      const e = officeEntry(q, "en");
      if (e) expect(leaks(e)).toBe(false);   // a model that copies the entry must not have its answer thrown away
    }
  });
});

describe("the helper's model call", () => {
  it("includes the office entry as one more numbered entry", async () => {
    const input = await sent("Who fixes a broken road in front of my house?");
    expect(input).toMatch(/\n\[\d\] Offices directory[^\n]*LGED/);
  });
  it("is unchanged when no word matches", async () => {
    expect(await sent("How do I change the language?")).not.toContain("Offices directory");
  });
});
