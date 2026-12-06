import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findHits, parseList } from "../../scripts/name-guard.mjs";

// Only invented names are used here. The real list lives outside the repository.
describe("name guard matching", () => {
  const { names, tooShort } = parseList("# comment\n\nZorblax Labs\nQu\nমেঘনা টিম\n");
  it("ignores comments, blanks and names that are too short", () => {
    expect(names).toHaveLength(2);
    expect(tooShort).toEqual([4]);
  });
  it("matches whole names, ignoring case and spacing, in Latin and Bangla", () => {
    expect(findHits("a", "we copied zorblax   LABS code", names)).toEqual([{ where: "a", line: 1 }]);
    expect(findHits("a", "x\nমেঘনা টিম এর কাজ", names)).toEqual([{ where: "a", line: 2 }]);
  });
  it("does not fire inside longer words", () => {
    expect(findHits("a", "Zorblax Labsmith and xZorblax Labs", names)).toEqual([]);
  });
});

describe("name guard script", () => {
  const script = path.resolve("scripts/name-guard.mjs");
  const run = (cwd: string, list?: string) => {
    try { return { code: 0, out: execFileSync("node", [script], { cwd, encoding: "utf8", env: { ...process.env, NAME_GUARD_LIST: list ?? path.join(cwd, "none.txt") } }) }; }
    catch (e) { const x = e as { status: number; stdout: string; stderr: string }; return { code: x.status, out: x.stdout + x.stderr }; }
  };
  const repo = () => {
    const d = mkdtempSync(path.join(tmpdir(), "ng-"));
    execFileSync("git", ["init", "-q"], { cwd: d });
    mkdirSync(path.join(d, "src"));
    return d;
  };
  it("skips without a list, passes on a clean repo, fails and hides the name on a hit", () => {
    const d = repo();
    writeFileSync(path.join(d, "src/a.ts"), "export const a = 1;\n");
    expect(run(d).code).toBe(0);
    expect(run(d).out).toContain("skipped");
    const list = path.join(mkdtempSync(path.join(tmpdir(), "ng-list-")), "list.txt"); // outside the repo, like the real list
    writeFileSync(list, "Zorblax Labs\n");
    expect(run(d, list).code).toBe(0);
    writeFileSync(path.join(d, "src/b.ts"), "// ported from Zorblax Labs\n");
    const bad = run(d, list);
    expect(bad.code).toBe(1);
    expect(bad.out).toContain("src/b.ts:1");
    expect(bad.out).not.toMatch(/zorblax/i);
  });
});
