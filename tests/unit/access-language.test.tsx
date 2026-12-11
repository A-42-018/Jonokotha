import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AccessControls } from "@/components/ui/AccessToolbar";
import { dict } from "@/lib/i18n";

describe("text size and contrast toolbar has a language switch (f-toolbar)", () => {
  it("offers the other language as a link to the same route the header uses, with a full accessible name and a 44 px target", () => {
    render(<AccessControls />);
    const link = screen.getByRole("link", { name: dict.bn.navLangSwitch });
    expect(link.getAttribute("href")).toBe("/lang");
    expect(link.textContent).toBe(dict.bn.switchLang);
    expect(link.className).toMatch(/min-h-11/);
    expect(screen.getByText(dict.bn.fpTbLang)).toBeTruthy();
  });
  it("keeps the text size and contrast controls", () => {
    render(<AccessControls />);
    expect(screen.getByRole("button", { name: dict.bn.tuLarger })).toBeTruthy();
    expect(screen.getByRole("button", { name: dict.bn.tuContrast })).toBeTruthy();
  });
});
