import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEMO_CASE_REF, REPLAY_STEPS, TOUR_STEPS, TOUR_TARGET_SECONDS, clock, stepReplay, tourOffsets, tourSeconds } from "@/lib/demo/tour";
import { dict } from "@/lib/i18n";

const root = process.cwd();
const kit = (f: string) => readFileSync(join(root, "docs/aibc/demo-kit", f), "utf8");

describe("guided tour (WP 12 / U1)", () => {
  it("is numbered 1..n and takes three minutes", () => {
    expect(TOUR_STEPS.map((s) => s.n)).toEqual(TOUR_STEPS.map((_, i) => i + 1));
    expect(tourSeconds()).toBe(TOUR_TARGET_SECONDS);
    expect(clock(tourSeconds())).toBe("3:00");
    expect(tourOffsets()[0]).toBe(0);
    expect(tourOffsets().at(-1)! + TOUR_STEPS.at(-1)!.seconds).toBe(TOUR_TARGET_SECONDS);
  });
  it("every step has a label status, a page that exists and text in both languages", () => {
    for (const s of TOUR_STEPS) {
      expect(["live", "sample", "demo", "planned"]).toContain(s.status);
      const base = s.href.split("/").filter(Boolean)[0] ?? "";
      expect(existsSync(join(root, "src/app", base)), s.href).toBe(true);
      for (const l of ["bn", "en"] as const) {
        expect(dict[l][`${s.key}Title` as const].length).toBeGreaterThan(2);
        expect(dict[l][`${s.key}Body` as const].length).toBeGreaterThan(2);
      }
    }
  });
  it("the tour's sample case exists in the simulated demo data and is not a real-looking reference", () => {
    expect(readFileSync(join(root, "src/lib/demo/cases.ts"), "utf8")).toContain(`"${DEMO_CASE_REF}"`);
    expect(DEMO_CASE_REF.startsWith("JKD-")).toBe(true);
  });
  it("only the office step needs a sign-in", () => {
    expect(TOUR_STEPS.filter((s) => s.needsSignIn).map((s) => s.n)).toEqual([4]);
  });
});

describe("replay of one case", () => {
  it("has a person at the start and the end, and the AI never acts last without a person after it", () => {
    expect(REPLAY_STEPS[0].human).toBe(true);
    expect(REPLAY_STEPS.at(-1)!.human).toBe(true);
    REPLAY_STEPS.forEach((s, i) => { if (!s.human) expect(REPLAY_STEPS[i + 1]?.human).toBe(true); });
  });
  it("has text in both languages and stays in range", () => {
    for (const s of REPLAY_STEPS) for (const l of ["bn", "en"] as const) expect(dict[l][s.key].length).toBeGreaterThan(5);
    expect(stepReplay(0, -1)).toBe(0);
    expect(stepReplay(REPLAY_STEPS.length - 1, 1)).toBe(REPLAY_STEPS.length - 1);
    expect(stepReplay(2, 1)).toBe(3);
  });
  it("labels itself as scripted demo in both languages", () => {
    expect(dict.en.dkReplayLabel).toMatch(/demo/i);
    expect(dict.bn.dkReplayLabel).toContain("ডেমো");
  });
});

describe("pitch kit: every claim points at something that exists", () => {
  const files = ["README.md", "one-pager.md", "architecture.md", "qa.md", "pitch-script.md", "recording-checklist.md"];
  it("all kit files exist", () => { for (const f of files) expect(existsSync(join(root, "docs/aibc/demo-kit", f)), f).toBe(true); });
  it("every file path or page route in backticks resolves", () => {
    const bad: string[] = [];
    for (const f of files) {
      for (const m of kit(f).matchAll(/`([^`\n]+)`/g)) {
        const tok = m[1].trim().replace(/[,.;:]+$/, "");
        if (/^(docs|src|tests|scripts)\/[\w./\[\]-]+$/.test(tok) && !tok.includes("*") && !tok.includes("...")) {
          if (!existsSync(join(root, tok))) bad.push(`${f}: ${tok}`);
        } else if (/^\/[a-z][\w-]*(\/[\w-]+)?$/.test(tok) && !tok.startsWith("/api")) {
          if (!existsSync(join(root, "src/app", tok.split("/")[1]))) bad.push(`${f}: ${tok}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
  it("the quoted accuracy numbers match the evaluation file", () => {
    const ev = readFileSync(join(root, "docs/aibc/eval-results.md"), "utf8");
    for (const n of ["96.6% (114/118)", "61.0% (72/118)", "100.0% (10/10)"]) expect(ev, n).toContain(n.replace("100.0%", "100.0%"));
    expect(kit("pitch-script.md")).toContain("96.6%");
  });
  it("the kit does not claim a review, a pilot or a price", () => {
    const all = files.map(kit).join("\n").toLowerCase();
    for (const bad of ["blockchain-based", "we are compliant", "has been reviewed by", "pilot is running", "per month ৳"]) expect(all).not.toContain(bad);
  });
});
