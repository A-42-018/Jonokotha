import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ReportForm from "@/components/ReportForm";
import FailureNote from "@/components/ui/FailureNote";
import RouteError from "@/components/ui/RouteError";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import { failureKind, type FailureKind } from "@/lib/failure";
import { DRAFT_KEY } from "@/lib/report";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/report" }));
afterEach(() => { localStorage.removeItem(DRAFT_KEY); vi.restoreAllMocks(); });

describe("failureKind", () => {
  it("tells the cases apart", () => {
    expect(failureKind({ status: 0 }, true)).toBe("offline");
    expect(failureKind(new TypeError("Failed to fetch"), true)).toBe("offline");
    expect(failureKind({ status: 500 }, false)).toBe("offline");
    expect(failureKind({ status: 429 }, true)).toBe("limit");
    expect(failureKind({ status: 401 }, true)).toBe("signin");
    expect(failureKind({ status: 503 }, true)).toBe("server");
    expect(failureKind({ status: 422 }, true)).toBe("other");
    expect(failureKind(new Error("x"), true)).toBe("other");
    // A bug in the page is not "no internet".
    expect(failureKind(new TypeError("Cannot read properties of undefined (reading 'map')"), true)).toBe("other");
  });
});

describe("FailureNote", () => {
  const kinds: FailureKind[] = ["offline", "limit", "server", "signin", "other"];
  it.each(["bn", "en"] as const)("says what happened, that nothing is lost and gives one next step (%s)", (lang) => {
    const t = dict[lang];
    for (const kind of kinds) {
      const { container, unmount } = render(<FailureNote t={t} kind={kind} onRetry={() => undefined} signInHref="/login" />);
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(container.querySelectorAll("p")).toHaveLength(3);
      expect(container.querySelectorAll("button, a")).toHaveLength(1);
      expect(container.textContent).not.toMatch(/\{|undefined|\[object/);
      unmount();
    }
  });
  it("retries on the button and never claims more than it knows", async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    render(<FailureNote t={dict.en} kind="server" onRetry={retry} safe="Your draft is on this phone." />);
    await user.click(screen.getByRole("button", { name: dict.en.stRetry }));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByText("Your draft is on this phone.")).toBeInTheDocument();
  });
  it("sign-in has a link, not a retry button", () => {
    render(<FailureNote t={dict.en} kind="signin" onRetry={() => undefined} signInHref="/login?next=/report" />);
    expect(screen.getByRole("link", { name: dict.en.fpFlSigninGo })).toHaveAttribute("href", "/login?next=/report");
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("in the report form", () => {
  const setup = () => render(<ToastProvider><ReportForm t={dict.en} lang="en" constituencyId="sample" /></ToastProvider>);
  it("a draft with no connection says so and offers one retry", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    setup();
    await user.type(screen.getByRole("textbox", { name: dict.en.rpQuickTitle }), "A big hole in the road");
    await user.click(screen.getByRole("button", { name: dict.en.draft }));
    expect(await screen.findByText(dict.en.fpFlOffline)).toBeInTheDocument();
    expect(screen.getByText(dict.en.fpFlOfflineNext)).toBeInTheDocument();
  });
  it("a draft that hits the limit says to wait", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 429 }));
    setup();
    await user.type(screen.getByRole("textbox", { name: dict.en.rpQuickTitle }), "A big hole in the road");
    await user.click(screen.getByRole("button", { name: dict.en.draft }));
    expect(await screen.findByText(dict.en.fpFlLimit)).toBeInTheDocument();
    expect(screen.getByText(dict.en.fpFlLimitNext)).toBeInTheDocument();
  });
  it("a draft the server could not make says the problem is on our side", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 503 }));
    setup();
    await user.type(screen.getByRole("textbox", { name: dict.en.rpQuickTitle }), "A big hole in the road");
    await user.click(screen.getByRole("button", { name: dict.en.draft }));
    expect(await screen.findByText(dict.en.fpFlServer)).toBeInTheDocument();
  });
});

describe("route errors", () => {
  it("with no connection the page error uses the offline words and one button", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<RouteError error={new Error("x")} retry={() => undefined} hint="Your draft is stored on this phone." />);
    expect(screen.getByRole("heading", { name: dict.bn.fpFlOffline })).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("any other error keeps the general message", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<RouteError error={new Error("boom")} retry={() => undefined} hint="h" />);
    expect(screen.getByRole("heading", { name: dict.bn.stErrorTitle })).toBeInTheDocument();
  });
});
