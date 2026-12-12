import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

let lang: "bn" | "en" = "en";
vi.mock("@/lib/i18n", async (orig) => ({ ...(await orig<typeof import("@/lib/i18n")>()), getLang: async () => lang }));

describe("page titles (B10)", () => {
  it("come from the string tables in the visitor's language", async () => {
    const { pageTitle } = await import("@/lib/page-title");
    const { dict } = await import("@/lib/i18n");
    for (lang of ["en", "bn"] as const) {
      const m = await pageTitle("hpTitle")();
      expect(m.title).toBe(`${dict[lang].hpTitle} — ${dict[lang].appName}`);
    }
    lang = "en";
    expect((await pageTitle("stTitle")()).title).not.toBe((await pageTitle("hpTitle")()).title);
  });
  it("the public pages that used to share the default title now set their own", () => {
    for (const p of ["help", "ideas", "polls", "login", "me", "settings", "report", "area", "ask", "notifications", "projects", "mp", "privacy", "terms"]) {
      expect(readFileSync(`src/app/${p}/page.tsx`, "utf8"), p).toMatch(/generateMetadata/);
    }
  });
});
