import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import { AccessControls } from "@/components/ui/AccessToolbar";
import { dict } from "@/lib/i18n";

// f-toolbar: automated checks of roles, names, focus order and axe rules for the text size / contrast / language controls.
// These are NOT a screen-reader test: no NVDA, JAWS, VoiceOver or TalkBack was used, and jsdom has no colour contrast or layout, so those are not covered.
describe("access toolbar: automated accessibility checks", () => {
  it("is one labelled landmark-like group with named controls", () => {
    render(<AccessControls />);
    expect(screen.getByRole("region", { name: dict.bn.tuTextSize })).toBeTruthy();
    for (const el of [...screen.getAllByRole("button"), screen.getByRole("link")]) {
      const name = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim();
      expect(name.length, el.outerHTML.slice(0, 80)).toBeGreaterThan(0);
    }
    expect(screen.getAllByRole("button")).toHaveLength(4);
  });

  it("gives the language link a name that contains its visible text (label in name)", () => {
    render(<AccessControls />);
    const link = screen.getByRole("link");
    expect(link.getAttribute("aria-label")).toContain(link.textContent!.trim());
    expect(link.getAttribute("href")).toBe("/lang");
  });

  it("uses a natural focus order: smaller is skipped at normal size, then size, larger, contrast, language", async () => {
    render(<AccessControls />);
    const user = userEvent.setup();
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) { await user.tab(); const a = document.activeElement as HTMLElement; if (a === document.body) break; seen.push(a.getAttribute("aria-label") ?? a.textContent!.replace(/A[−+]?/, "").trim()); }
    expect(seen).toEqual([dict.bn.tuNormal, dict.bn.tuLarger, dict.bn.tuContrast, dict.bn.navLangSwitch]);
    expect(document.querySelectorAll("[tabindex]:not([tabindex='0']):not([tabindex='-1'])")).toHaveLength(0);
  });

  it("reports state to assistive technology: pressed for normal size, disabled for smaller", () => {
    render(<AccessControls />);
    expect(screen.getByRole("button", { name: dict.bn.tuNormal }).getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByRole("button", { name: dict.bn.tuSmaller }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: dict.bn.tuContrast }).getAttribute("aria-pressed")).toBe("false");
  });

  it("can be used from the keyboard alone: Enter on the larger button changes the pressed state", async () => {
    render(<AccessControls />);
    const user = userEvent.setup();
    await user.tab(); await user.tab();
    expect((document.activeElement as HTMLElement).getAttribute("aria-label") ?? document.activeElement!.textContent).toContain(dict.bn.tuLarger);
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: dict.bn.tuNormal }).getAttribute("aria-pressed")).toBe("false");
  });

  it("has no axe-core violations in the rules jsdom can evaluate", async () => {
    const { container } = render(<main><AccessControls /></main>);
    const res = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 60)).join(" | ")}`)).toEqual([]);
  });
});
