// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AccountMenu from "@/components/AccountMenu";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(cleanup);

const labels = { account: "Account", signIn: "Sign in", signOut: "Sign out", signingOut: "Signing out", staff: "Staff", admin: "Admin", citizen: "Citizen", profile: "Profile", settings: "Settings", office: "Office", menu: "Account menu" };

describe("account menu", () => {
  it("loads the drop-down on the first click, and Escape closes it", async () => {
    render(<AccountMenu email="person@example.test" role="citizen" labels={labels} />);
    expect(screen.queryByText("Sign out")).toBeNull();
    const button = screen.getByRole("button", { name: "Account: person@example.test" });
    fireEvent.click(button);
    expect(await screen.findByText("Sign out")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("Sign out")).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("is a sign-in link for a visitor", () => {
    render(<AccountMenu email={null} role={null} labels={labels} />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });
});
