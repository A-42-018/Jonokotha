import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";

const run = (env: Record<string, string>, ...a: string[]) =>
  spawnSync(process.execPath, ["scripts/check-flags.mjs", ...a], { cwd: process.cwd(), env: { PATH: process.env.PATH ?? "", CHECK_FLAGS_NO_FILES: "1", ...env } as unknown as NodeJS.ProcessEnv, encoding: "utf8" });

describe("scripts/check-flags.mjs", () => {
  it("lists the helper switches and says off when none is set", () => {
    const r = run({});
    expect(r.stdout).toContain("NEXT_PUBLIC_FLAG_DADU_VOICE");
    expect(r.stdout).toContain("Dadu helper: OFF");
  });
  it("shows on only for the value 1", () => {
    expect(run({ NEXT_PUBLIC_FLAG_DADU: "1" }).stdout).toMatch(/ON\s+NEXT_PUBLIC_FLAG_DADU\b/);
    expect(run({ NEXT_PUBLIC_FLAG_DADU: "true" }).stdout).toMatch(/off\s+NEXT_PUBLIC_FLAG_DADU\b/);
  });
  it("--helper fails without the helper switch and passes with it", () => {
    expect(run({}, "--helper").status).toBe(1);
    expect(run({ NEXT_PUBLIC_FLAG_DADU: "1" }, "--helper").status).toBe(0);
  });
});
