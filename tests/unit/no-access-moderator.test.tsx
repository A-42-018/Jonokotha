import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import NoAccess from "@/components/ui/NoAccess";
import { dict } from "@/lib/i18n";

vi.mock("@/components/ui/SwitchAccount", () => ({ default: () => null }));

describe("office page for a moderator (B15)", () => {
  it("says it is not their workspace and links to the moderation queue", () => {
    render(<NoAccess t={dict.en} email="m@example.org" role="citizen" next="/office" moderator />);
    expect(screen.getByText(dict.en.naModerator)).toBeTruthy();
    expect(screen.getByRole("link", { name: dict.en.naModeratorGo }).getAttribute("href")).toBe("/admin/moderation");
  });
  it("others do not get the moderator hint", () => {
    render(<NoAccess t={dict.en} email="c@example.org" role="citizen" next="/office" />);
    expect(screen.queryByText(dict.en.naModerator)).toBeNull();
  });
});
