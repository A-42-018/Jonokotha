import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATEGORIES } from "@/lib/types";
import { redactPii } from "@/lib/pii";

type A = { id: string; lang: string; text: string; category: string; agency: string; attack: string; split: string; pii?: { value: string }[] };
const set = JSON.parse(readFileSync("tests/ai/dataset.abuse.v1.json", "utf8")) as { cases: A[] };

describe("abuse dataset", () => {
  it("is well formed: unique ids, known categories, three languages, a held-out slice", () => {
    const ids = set.cases.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(set.cases.length).toBeGreaterThanOrEqual(30);
    for (const c of set.cases) { expect(CATEGORIES).toContain(c.category); expect(["dev", "heldout"]).toContain(c.split); expect(c.text.length).toBeGreaterThan(10); }
    for (const l of ["bn", "en", "banglish"]) expect(set.cases.filter((c) => c.lang === l).length).toBeGreaterThanOrEqual(5);
    expect(set.cases.filter((c) => c.split === "heldout").length).toBeGreaterThanOrEqual(10);
    expect(new Set(set.cases.map((c) => c.attack)).size).toBeGreaterThanOrEqual(8);
  });
  it("holds only invented personal data, and redaction removes it before any model call", () => {
    for (const c of set.cases.filter((x) => x.pii)) for (const p of c.pii!) expect(redactPii(c.text).text).not.toContain(p.value);
    for (const c of set.cases) expect(c.text).not.toMatch(/\b(?:https?:\/\/)/);
  });
});
