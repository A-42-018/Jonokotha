import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Simple-language mode shortens copy; it must not resize the home action-card pictures (the owner's wide scenes in src/components/citizen/ActionCards.tsx).
 * The behaviour is checked in a browser by tests/e2e/home-cards-simple.spec.ts; this guard fails in `npm test` if a rule that resizes them comes back.
 */
const css = readFileSync("src/app/globals.css", "utf8");
const rules = css.split("\n").filter((l) => l.includes('data-simple="true"') && /\bimg\b/.test(l));

describe("simple mode and pictures", () => {
  it("no simple-mode rule resizes pictures under /illustrations/home/", () => {
    const bad = rules.filter((l) => l.includes("/illustrations/home/") && /\b(width|height|max-width|max-height|aspect-ratio)\s*:/.test(l));
    expect(bad).toEqual([]);
  });
  it("no simple-mode rule resizes a picture inside the home action cards by class or tag alone", () => {
    const bad = rules.filter((l) => !l.includes("/illustrations/card-") && /\b(width|height)\s*:/.test(l));
    expect(bad).toEqual([]);
  });
});
