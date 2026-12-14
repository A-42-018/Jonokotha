import { describe, expect, it } from "vitest";
import { helperData, scoreHelper } from "../ai/helper.eval";

/**
 * Dadu answers what was asked. 112 invented citizen questions (tests/ai/dataset.helper.v1.json) go through the scripted brain, as a signed-out person sees it.
 * "Right" means the answer links to the page a good answer needs, or comes from the right topic. The one hard rule: a confident answer is never a wrong one.
 * A question the keywords cannot settle is handed to the model layer (needsModel), which is checked in helper-ai.test.ts and helper-quality.test.ts.
 * Three splits: `dev` (used while writing the keywords: must be 100%), `heldout` (scored 70.0% untuned, then used to widen the vocabulary) and `fresh` (written after that, never tuned against).
 */
const data = helperData();
const scored = scoreHelper(data.cases);
const split = (s: string) => scored.filter((x) => (x.c.split ?? "dev") === s);

describe("Dadu answers realistic questions", () => {
  it("has at least 20 questions across the main topics", () => {
    expect(data.cases.length).toBeGreaterThanOrEqual(20);
    for (const t of ["report", "mp", "status", "notices", "privacy", "login", "offices"]) expect(data.cases.filter((c) => c.topic === t).length, t).toBeGreaterThanOrEqual(3);
    expect(new Set(data.cases.map((c) => c.id)).size).toBe(data.cases.length);
    expect(data.cases.some((c) => c.lang === "bn" && /^[a-z ,?]+$/i.test(c.q))).toBe(true);   // Banglish is covered
  });
  it("never answers confidently and wrongly, in any split", () => {
    expect(scored.filter((x) => x.wrongConfident).map((x) => `${x.c.id} ${x.c.q} -> ${x.out.intent} ${x.links.join(",")}`)).toEqual([]);
  });
  it("the tuned set stays right (regression guard)", () => {
    expect(split("dev").filter((x) => !x.correct).map((x) => `${x.c.id} ${x.out.intent}`)).toEqual([]);
  });
  it("the fresh set is answered right by keywords or left to the model, and keywords alone get most of it right", () => {
    const fresh = split("fresh");
    expect(fresh.length).toBeGreaterThanOrEqual(20);
    expect(fresh.filter((x) => !x.correct && !x.model).map((x) => x.c.id)).toEqual([]);
    expect(fresh.filter((x) => x.correct).length / fresh.length).toBeGreaterThanOrEqual(0.55);   // measured 60.0% on 2026-12-14; the rest is the model's job
  });
  it("a question about something the site does not say gets an honest answer, never a link-bearing guess", () => {
    for (const x of scored.filter((s) => s.c.unknown && !s.c.hrefs)) {
      expect(x.out.source === "rules" || x.model, x.c.q).toBe(true);
      expect(x.correct || x.model, x.c.q).toBe(true);
    }
  });
});
