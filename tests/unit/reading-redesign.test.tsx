import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Accessibility from "@/app/accessibility/page";
import Contact from "@/app/help/contact/page";
import Offline from "@/app/offline/page";
import { dict } from "@/lib/i18n";

vi.mock("@/lib/i18n", async (orig) => ({ ...(await orig<typeof import("@/lib/i18n")>()), getLang: async () => "bn" }));

const t = dict.bn;

describe("offline page", () => {
  it("retries with a plain link and offers a 999 call, with no script needed", async () => {
    render(await Offline());
    expect(screen.getByRole("heading", { level: 1, name: t.stOfflineTitle })).toBeInTheDocument();
    // An empty href means "this address again". Testing Library gives such a link no role, so it is found by its text.
    expect(screen.getByText(t.rdRetry).closest("a")).toHaveAttribute("href", "");
    expect(screen.getByRole("link", { name: t.rdEmergency })).toHaveAttribute("href", "tel:999");
  });
});

describe("reporting an accessibility problem", () => {
  it("the statement links to the contact form with that topic", async () => {
    render(await Accessibility());
    for (const a of screen.getAllByRole("link", { name: t.rdBarrier })) expect(a).toHaveAttribute("href", "/help/contact?kind=access");
  });
  it("the contact form opens with the topic already chosen, and with the usual one otherwise", async () => {
    const first = render(await Contact({ searchParams: Promise.resolve({ kind: "access" }) }));
    expect(screen.getByRole("radio", { name: t.hrKindAccess })).toBeChecked();
    first.unmount();
    render(await Contact());
    expect(screen.getByRole("radio", { name: t.spKindQuestion })).toBeChecked();
  });
});
