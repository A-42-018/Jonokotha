import { existsSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import TrustChip from "@/components/ui/TrustChip";
import { dict } from "@/lib/i18n";
import { historyState, TRUST_CLAIMS } from "@/lib/trust";

describe("trust claims", () => {
  it("every claim has text in both languages and evidence that exists in the project", () => {
    expect(TRUST_CLAIMS.length).toBeGreaterThanOrEqual(10);
    for (const c of TRUST_CLAIMS) {
      expect(c.evidence.length, c.id).toBeGreaterThan(0);
      for (const e of c.evidence) expect(existsSync(e), `${c.id}: ${e}`).toBe(true);
      for (const lang of ["bn", "en"] as const) expect((dict[lang] as unknown as Record<string, string>)[c.key], `${c.id} ${lang}`).toBeTruthy();
    }
  });
  it("never states a retention period or the word safe", () => {
    for (const lang of ["bn", "en"] as const) {
      for (const c of TRUST_CLAIMS.filter((x) => x.id === "keep" || x.id === "voice")) {
        const text = (dict[lang] as unknown as Record<string, string>)[c.key];
        expect(text).not.toMatch(/\d+\s*(days?|months?|years?|দিন|মাস|বছর)/i);
      }
      expect(Object.entries(dict[lang]).filter(([k, v]) => k.startsWith("fpTr") && /\bsafe\b|নিরাপদ/i.test(String(v)))).toEqual([]);
    }
  });
});

describe("historyState", () => {
  it("is none without a real, dated check", () => {
    expect(historyState(null)).toBe("none");
    expect(historyState(undefined)).toBe("none");
    expect(historyState({ at: "", matched: true })).toBe("none");
    expect(historyState({ at: "not a date", matched: true })).toBe("none");
  });
  it("is matched or mismatch only with a check", () => {
    expect(historyState({ at: "2026-12-01T00:00:00Z", matched: true })).toBe("matched");
    expect(historyState({ at: "2026-12-01T00:00:00Z", matched: false })).toBe("mismatch");
  });
});

describe("TrustChip", () => {
  it("opens a plain explanation that does not say intact, and links to the full page", () => {
    render(<TrustChip />);
    const btn = screen.getByRole("button", { name: /How your data is protected|আপনার তথ্য কীভাবে সুরক্ষিত/ });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("region");
    expect(panel.textContent).toMatch(/not shown here yet|এখানে এখনো দেখানো হয় না/);
    expect(panel.textContent).not.toMatch(/history was checked|যাচাই করা হয়েছে/);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/trust");
  });
  it("says matched only for a real check", () => {
    render(<TrustChip check={{ at: "2026-12-01T00:00:00Z", matched: true }} />);
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("region").textContent).toMatch(/checked on|যাচাই করা হয়েছে/);
  });
});
