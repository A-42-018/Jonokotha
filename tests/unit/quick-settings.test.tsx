import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import I18nProvider from "@/components/ui/I18nProvider";
import QuickSettings from "@/components/ui/QuickSettings";
import { dict } from "@/lib/i18n";

const t = dict.bn;
const ui = () => render(<I18nProvider lang="bn" dicts={{ bn: t }}><QuickSettings /></I18nProvider>);

describe("QuickSettings", () => {
  afterEach(() => localStorage.clear());

  it("opens and closes its panel from the keyboard and gives focus back to the tab", () => {
    ui();
    const tab = screen.getByRole("button", { name: t.qsOpen });
    expect(tab).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(tab, { detail: 0 });
    expect(tab).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("dialog", { name: t.qsTitle })).toBeVisible();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(tab).toHaveAttribute("aria-expanded", "false");
    expect(tab).toHaveFocus();
  });

  it("changes text size and contrast on this device only", () => {
    ui();
    fireEvent.click(screen.getByRole("button", { name: t.qsOpen }), { detail: 0 });
    fireEvent.click(screen.getByRole("button", { name: t.tuLarger }));
    expect(localStorage.getItem("jk-text-size")).toBe(JSON.stringify("large"));
    const sw = screen.getByRole("switch", { name: t.tuContrast });
    fireEvent.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("link", { name: new RegExp(t.qsAll) })).toHaveAttribute("href", "/settings");
  });

  it("moves with the arrow keys, stays within the screen and remembers the place", () => {
    ui();
    const tab = screen.getByRole("button", { name: t.qsOpen });
    fireEvent.keyDown(tab, { key: "ArrowUp" });
    // `top` is a CSS clamp() so it stays clear of the Dadu button on short (landscape) viewports; jsdom's
    // style parser doesn't support clamp() and silently drops the whole declaration, so the remembered
    // position (what actually drives it) is asserted via localStorage instead of the rendered style.
    expect(localStorage.getItem("jk-qs-y")).toBe("68");
    for (let i = 0; i < 20; i++) fireEvent.keyDown(tab, { key: "ArrowDown" });
    expect(localStorage.getItem("jk-qs-y")).toBe("86");
  });
});
