import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const wf = readFileSync(".github/workflows/eval-real.yml", "utf8");

describe("real-model workflow is safe by default", () => {
  it("never runs on a fork", () => { expect(wf).toMatch(/if:\s*github\.event\.repository\.fork == false/); });
  it("needs an explicit spend cap and has no default for it", () => {
    expect(wf).toMatch(/EVAL_MAX_CALLS must be a whole number/);
    expect(wf).not.toMatch(/EVAL_MAX_CALLS \|\|/);
  });
  it("skips without the key and the secret", () => {
    expect(wf).toContain("secret ANTHROPIC_API_KEY is not set"); expect(wf).toContain("secret CRON_SECRET is not set");
  });
  it("gates every step after the preflight", () => {
    const steps = wf.split(/\n      - /).slice(1);
    expect(steps.length).toBeGreaterThan(5);
    for (const s of steps.slice(1)) expect(s, s.slice(0, 60)).toContain("steps.pre.outputs.go == 'yes'");
  });
  it("keeps the weekly schedule behind SCHEDULES_ON and read-only permissions", () => {
    expect(wf).toContain("vars.SCHEDULES_ON == 'true'"); expect(wf).toMatch(/permissions:\s*\n\s*contents: read/);
  });
});
