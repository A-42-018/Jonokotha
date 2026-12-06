import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.fn();
vi.mock("@/lib/anthropic", () => ({ anthropic: () => ({ messages: { create } }) }));
vi.mock("@/lib/ai/log", () => ({ logAiRun: async () => "run-1" }));

import { proposeThemes } from "@/lib/ai/themes";
import { baselineThemes, isSupported, langOf, MIN_SHOWN, promptList, shownCount, sourceHref, vetThemes, type VoiceItem } from "@/lib/themes/core";
import { decideTheme, generateThemes } from "@/lib/themes/service";

type Set = { id: string; items: (Omit<VoiceItem, "link_ref" | "created_at"> & { topic: string })[] };
const data = JSON.parse(readFileSync("tests/ai/dataset.themes.v1.json", "utf8")) as { sets: Set[]; checks: { id: string; set: string; item_numbers: number[]; title: string; summary: string; lang: "bn" | "en"; supported: boolean; known_limit?: boolean }[]; bad_numbers: { set: string; item_numbers: number[] }[] };
const items = (id: string): VoiceItem[] => data.sets.find((s) => s.id === id)!.items.map((i) => ({ kind: i.kind, ref: i.ref, link_ref: i.ref, title: i.title, body: i.body, created_at: "2026-12-01T00:00:00Z" }));

beforeEach(() => { create.mockReset(); process.env.ANTHROPIC_API_KEY = "test-key"; });
afterEach(() => { delete process.env.ANTHROPIC_API_KEY; });

describe("themes: small-count rule and links", () => {
  it("hides counts under 5", () => {
    expect(MIN_SHOWN).toBe(5);
    expect([0, 1, 2, 4].map(shownCount)).toEqual([null, null, null, null]);
    expect([5, 6, 40].map(shownCount)).toEqual([5, 6, 40]);
  });
  it("every source kind has a real page to open", () => {
    expect(sourceHref("issue", "JK-1")).toBe("/issue/JK-1");
    expect(sourceHref("idea", "ID-2026-1001")).toBe("/ideas/ID-2026-1001");
    expect(sourceHref("statement", "CN-2026-1000")).toBe("/consultations/CN-2026-1000");
    expect(sourceHref("question", "Q-1")).toBe("/ask");
    expect(sourceHref("issue", "a b/c")).toBe("/issue/a%20b%2Fc");
  });
  it("language of a text follows its script", () => {
    expect(langOf("রাস্তায় গর্ত")).toBe("bn");
    expect(langOf("A pothole near the market")).toBe("en");
  });
  it("the model list is numbered, cut and has no author", () => {
    const list = promptList([{ kind: "idea", ref: "x", link_ref: "x", title: "T", body: "b".repeat(900), created_at: "2026-12-01T00:00:00Z" }], (s) => s);
    expect(list.startsWith("[1] (idea) T. ")).toBe(true);
    expect(list.length).toBeLessThan(330);
  });
});

describe("themes: the baseline (no model)", () => {
  it("groups by keyword category, only groups of two or more, every source is a real item", () => {
    const set = items("A");
    const themes = baselineThemes(set);
    expect(themes.length).toBeGreaterThanOrEqual(3);
    const refs = new Set(set.map((i) => `${i.kind}:${i.ref}`));
    for (const t of themes) {
      expect(t.sources.length).toBeGreaterThanOrEqual(2);
      for (const s of t.sources) expect(refs.has(`${s.kind}:${s.ref}`)).toBe(true);
      expect(t.summary).not.toMatch(/[0-9০-৯]/);   // nothing in the fixed sentence that could be a number
    }
  });
  it("the text with no topic word is left out, never forced into a theme", () => {
    const set = items("A");
    const used = new Set(baselineThemes(set).flatMap((t) => t.sources.map((s) => s.ref)));
    expect(used.has("ID-T-12")).toBe(false);
    expect(used.has("Q-T-13")).toBe(false);
  });
  it("few texts make no theme", () => { expect(baselineThemes(items("A").slice(0, 1))).toEqual([]); });
});

describe("themes: the support check on theme text (same rules as reply drafts)", () => {
  for (const c of data.checks.filter((x) => !x.known_limit)) {
    it(`${c.id}: ${c.supported ? "kept" : "dropped"}`, () => {
      const r = vetThemes([{ title: c.title, summary: c.summary, lang: c.lang, item_numbers: c.item_numbers }], items(c.set));
      expect(r.themes.length === 1, c.summary).toBe(c.supported);
    });
  }
  it("a number written in words passes: a stated limit, staff still read every theme", () => {
    const c = data.checks.find((x) => x.known_limit)!;
    expect(isSupported(c.summary, items(c.set).slice(8, 10))).toBe(true);
  });
  for (const b of data.bad_numbers) {
    it(`bad item numbers ${JSON.stringify(b.item_numbers)} are dropped`, () => {
      const r = vetThemes([{ title: "Some title", summary: "Some plain summary here.", lang: "en", item_numbers: b.item_numbers }], items(b.set));
      expect(r.themes).toEqual([]);
      expect(r.dropped).toHaveLength(1);
    });
  }
});

describe("themes: proposeThemes goes through runAgent and falls back", () => {
  const tool = (input: unknown) => ({ content: [{ type: "tool_use", name: "submit_themes", input }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 5 } });
  it("a valid model answer is kept, labelled ai, and each theme links to real sources", async () => {
    create.mockResolvedValue(tool({ themes: [{ title: "রাস্তার গর্ত", summary: "রাস্তার গর্ত নিয়ে একাধিক লেখা এসেছে।", lang: "bn", item_numbers: [1, 2, 3] }] }));
    const r = await proposeThemes(items("A"));
    expect(r.method).toBe("ai");
    expect(r.themes).toHaveLength(1);
    expect(r.themes[0].sources.map((s) => s.ref)).toEqual(["ID-T-1", "JK-T-2", "Q-T-3"]);
    expect(create.mock.calls[0][0].tool_choice).toEqual({ type: "tool", name: "submit_themes" });
  });
  it("an invented number sends the batch to the baseline, labelled baseline", async () => {
    create.mockResolvedValue(tool({ themes: [{ title: "রাস্তার গর্ত", summary: "১২ জন বলেছেন রাস্তা খারাপ।", lang: "bn", item_numbers: [1, 2, 3] }] }));
    const r = await proposeThemes(items("A"));
    expect(r).toMatchObject({ method: "baseline", model: null, reason: "unsupported" });
    expect(r.themes.length).toBeGreaterThan(0);
  });
  it("a refusal, a timeout or no key all give the baseline", async () => {
    create.mockResolvedValue({ content: [], stop_reason: "refusal", usage: {} });
    expect((await proposeThemes(items("A"))).method).toBe("baseline");
    create.mockRejectedValue(Object.assign(new Error("timed out"), { name: "TimeoutError" }));
    expect(await proposeThemes(items("A"))).toMatchObject({ method: "baseline", reason: "timeout" });
    delete process.env.ANTHROPIC_API_KEY;
    expect(await proposeThemes(items("A"))).toMatchObject({ method: "baseline", reason: "no_key" });
  });
});

describe("themes: the service", () => {
  const ctx = (over: Record<string, unknown>) => ({ url: new URL("http://x/api/v1/office/themes"), params: {}, rid: "r-12345678", ...over }) as never;
  it("drafting is refused for people who may not publish, before any model call", async () => {
    const citizen = { id: "u", role: "citizen", offices: [], aal: "aal1" };
    await expect(generateThemes(ctx({ body: { constituency: "dhaka-1" }, actor: citizen, user: { id: "u" } }))).rejects.toMatchObject({ code: "forbidden" });
    const officer = { id: "u", role: "staff", offices: [{ constituencyId: "c", constituencyKey: "dhaka-1", officeRole: "case_officer" }], aal: "aal1" };
    await expect(generateThemes(ctx({ body: { constituency: "dhaka-1" }, actor: officer, user: { id: "u" } }))).rejects.toMatchObject({ code: "forbidden" });
    expect(create).not.toHaveBeenCalled();
  });
  it("too few public texts: nothing is drafted and no model is called", async () => {
    const b: Record<string, unknown> = {}; for (const m of ["select", "eq", "order"]) b[m] = () => b; b.limit = async () => ({ data: items("A").slice(0, 2), error: null });
    const mgr = { id: "u", role: "staff", offices: [{ constituencyId: "c", constituencyKey: "dhaka-1", officeRole: "office_manager" }], aal: "aal1" };
    const r = await generateThemes(ctx({ body: { constituency: "dhaka-1" }, actor: mgr, user: { id: "u" }, sb: { from: () => b } }));
    expect(r.data).toMatchObject({ created: 0, reason: "too_few" });
    expect(create).not.toHaveBeenCalled();
  });
  it("edited text that adds a number its sources lack is refused before the database is asked to approve", async () => {
    const rpc = vi.fn();
    const sb = {
      rpc,
      from: (t: string) => {
        const b: Record<string, unknown> = {}; for (const m of ["select", "eq", "in"]) b[m] = () => b;
        if (t === "voice_themes") b.maybeSingle = async () => ({ data: { title: "T title", summary: "S summary here", voice_theme_sources: [{ kind: "idea", ref: "ID-T-1" }, { kind: "issue", ref: "JK-T-2" }] }, error: null });
        else b.then = (f: (v: unknown) => unknown) => f({ data: items("A").slice(0, 2), error: null });
        return b;
      },
    };
    await expect(decideTheme(ctx({ params: { ref: "TH-2026-1001" }, body: { decision: "approve", summary: "৪০টি পরিবার ভুগছে বলে লেখা এসেছে।" }, sb }))).rejects.toMatchObject({ code: "validation_failed" });
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValue({ data: { ref: "TH-2026-1001", status: "approved" }, error: null });
    await expect(decideTheme(ctx({ params: { ref: "TH-2026-1001" }, body: { decision: "approve", summary: "রাস্তার গর্ত নিয়ে লেখা এসেছে।" }, sb }))).resolves.toMatchObject({ data: { status: "approved" } });
  });
  it("a bad reference or an unknown field is a validation error", async () => {
    await expect(decideTheme(ctx({ params: { ref: "nope" }, body: { decision: "approve" } }))).rejects.toMatchObject({ code: "validation_failed" });
    await expect(decideTheme(ctx({ params: { ref: "TH-2026-1001" }, body: { decision: "approve", author: "x" } }))).rejects.toMatchObject({ code: "validation_failed" });
  });
});
