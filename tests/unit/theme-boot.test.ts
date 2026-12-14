import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_BOOT_SCRIPT, THEME_KEY } from "@/lib/theme";

/** The head script must reach the same answer as resolveTheme for every saved choice, before React starts. */
function run(saved: string | null, phoneDark: boolean) {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
  if (saved !== null) localStorage.setItem(THEME_KEY, saved);
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: phoneDark && q.includes("dark"), media: q, addEventListener() {}, removeEventListener() {} }));
  new Function(THEME_BOOT_SCRIPT)();
  return document.documentElement.dataset.theme ?? "light";
}

describe("THEME_BOOT_SCRIPT", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { vi.unstubAllGlobals(); delete document.documentElement.dataset.theme; });

  it("a saved dark choice is dark whatever the phone says", () => {
    expect(run(JSON.stringify("dark"), false)).toBe("dark");
    expect(run(JSON.stringify("dark"), true)).toBe("dark");
  });
  it("a saved light choice stays light even on a dark phone", () => {
    expect(run(JSON.stringify("light"), true)).toBe("light");
  });
  it("system, nothing saved, or a damaged value follows the phone", () => {
    expect(run(JSON.stringify("system"), true)).toBe("dark");
    expect(run(JSON.stringify("system"), false)).toBe("light");
    expect(run(null, true)).toBe("dark");
    expect(run(null, false)).toBe("light");
    expect(run("{not json", true)).toBe("dark");
    expect(run("{not json", false)).toBe("light");
    expect(run(JSON.stringify("purple"), true)).toBe("dark");
  });
  it("never throws when storage is blocked", () => {
    vi.stubGlobal("localStorage", { getItem() { throw new Error("blocked"); } });
    expect(() => new Function(THEME_BOOT_SCRIPT)()).not.toThrow();
  });
});
