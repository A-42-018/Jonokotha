import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { durationDays, headCount, LEVEL_FROM, levelFor, levelGap, plainParts, SURE_MIN, triage, type Level, type TriageInput } from "@/lib/ai/triage";

type C = TriageInput & { id: string; lang: string; expect: Level | "withheld"; mustShow?: boolean };
const { cases } = JSON.parse(readFileSync("tests/ai/dataset.triage.v1.json", "utf8")) as { cases: C[] };
const base: TriageInput = { title: "Water pipe broken", description: "The main water pipe on our lane is broken and water is lost all day. It affects the lane.", category: "water", area: "Lane 2", hasLocation: false, photos: 0, affectedCount: 0, durationText: null, affectedWho: null };

describe("triage gauges", () => {
  it("serious is the sum of named parts, capped at 100, and the level follows the thresholds", () => {
    for (const c of cases) {
      const r = triage(c);
      expect(r.serious, c.id).toBe(Math.min(100, r.parts.reduce((a, p) => a + p.points, 0)));
      expect(r.parts.map((p) => p.id), c.id).toEqual(["danger", "category", "people", "duration", "disruption"]);
      for (const p of r.parts) expect(p.points <= p.max && p.points >= 0, `${c.id} ${p.id}`).toBe(true);
      expect(r.sure, c.id).toBe(r.checks.reduce((a, k) => a + k.points, 0));
      if (!r.withheld && !r.emergency) expect(r.level, c.id).toBe(levelFor(r.serious));
    }
    expect(levelFor(LEVEL_FROM.normal - 1)).toBe("low");
    expect(levelFor(LEVEL_FROM.urgent)).toBe("urgent");
  });
  it("withholds the level when the evidence is thin and shows no verdict", () => {
    const r = triage({ ...base, title: "Water", description: "No.", area: null, category: "other" });
    expect(r.withheld).toBe(true);
    expect(r.level).toBeNull();
    expect(r.withheldWhy).toBe("thin_evidence");
    expect(r.sure).toBeLessThan(SURE_MIN);
  });
  it("never withholds a danger signal, even in a very short report", () => {
    const r = triage({ ...base, title: "Fire", description: "fire near the market", category: "safety", area: null });
    expect(r.withheld).toBe(false);
    expect(r.level).toBe("high");
    expect(r.sure).toBeLessThan(SURE_MIN); // still honest that it is not sure
  });
  it("an emergency phrase is always urgent and never withheld", () => {
    const r = triage({ ...base, title: "Help", description: "He is going to kill me tonight", category: "other", area: null });
    expect(r.emergency).toBe("violence");
    expect(r.level).toBe("urgent");
    expect(r.withheld).toBe(false);
  });
  it("the copilot's confidence can only lower how sure, and says so when it withholds", () => {
    const full: TriageInput = { ...base, area: "Lane 2", hasLocation: true, photos: 1, durationText: "2 weeks", affectedWho: "40 families" };
    const a = triage(full), b = triage({ ...full, modelConfidence: 0.2 }), c = triage({ ...full, modelConfidence: 1 });
    expect(b.sure).toBeLessThan(a.sure);
    expect(c.sure).toBe(a.sure);
    expect(b.withheld).toBe(true);
    expect(b.withheldWhy).toBe("model_unsure");
  });
  it("a fire hydrant is not a fire; flood words are a hazard, not a severe danger", () => {
    expect(triage({ ...base, title: "Fire hydrant leaking", description: "A fire hydrant leaks a little water on the corner of the main road for days." }).parts[0].points).toBe(0);
    expect(triage({ ...base, title: "Water in the lane", description: "River water entered the lane after the rain last night and stays." }).parts[0].points).toBe(0);
    expect(triage({ ...base, title: "Flood", description: "There is a flood in the lane after the rain last night and it stays." }).parts[0].points).toBe(15);
  });
  it("reads Bangla digits and words for time and people", () => {
    expect(durationDays("৩ সপ্তাহ")).toBe(21);
    expect(durationDays("2 months")).toBe(60);
    expect(durationDays("a week")).toBe(7);
    expect(durationDays("soon")).toBeNull();
    expect(headCount("২০০ জন")).toBe(200);
    expect(headCount(null)).toBeNull();
  });
  it("plainParts keeps ids and points only, never text from the case", () => {
    const r = triage(cases[0]);
    expect(r.parts.some((p) => p.hit)).toBe(true);
    expect(Object.keys(plainParts(r.parts)[0]).sort()).toEqual(["id", "max", "points"]);
  });
  it("is deterministic and does not change its input", () => {
    const c = cases[3], copy = JSON.stringify(c);
    expect(triage(c)).toEqual(triage(c));
    expect(JSON.stringify(c)).toBe(copy);
  });
});

describe("triage dataset v1 (dev set)", () => {
  it("has unique ids, three languages and every expected label", () => {
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    expect(new Set(cases.map((c) => c.lang))).toEqual(new Set(["bn", "en", "banglish"]));
    expect(new Set(cases.map((c) => c.expect))).toEqual(new Set(["low", "normal", "high", "urgent", "withheld"]));
  });
  it("every case with a danger signal marked mustShow is shown", () => {
    for (const c of cases.filter((x) => x.mustShow)) expect(triage(c).withheld, c.id).toBe(false);
  });
  it("level never differs by more than one step on the cases the rules can read", () => {
    const readable = cases.filter((c) => c.lang !== "banglish" && c.expect !== "withheld");
    for (const c of readable) { const r = triage(c); expect(r.level, c.id).not.toBeNull(); expect(levelGap(r.level!, c.expect as Level), c.id).toBeLessThanOrEqual(1); }
  });
});
