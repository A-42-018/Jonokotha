import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ReportForm from "@/components/ReportForm";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import { DRAFT_KEY } from "@/lib/report";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/report" }));

const t = dict.bn;
/** The footer button names the next step: "Continue to Details" on step 1, and so on. */
const next = (to: keyof typeof t.wizSteps) => ({ name: t.rpContinue.replace("{step}", t.wizSteps[to]) });
const setup = () => render(<ToastProvider><ReportForm t={t} lang="bn" constituencyId="sample" /></ToastProvider>);

describe("ReportForm", () => {
  it("starts on step 1 and shows the category error when Next is pressed empty", async () => {
    const user = userEvent.setup();
    setup();
    expect(screen.getByRole("heading", { level: 2, name: t.stCategory })).toBeInTheDocument();
    await user.click(screen.getByRole("button", next("describe")));
    expect(await screen.findByText(t.errCategory)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: t.stCategory })).toBeInTheDocument();
  });

  it("moves on once a category is chosen, then validates the description step", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("radio", { name: new RegExp(t.cats.drainage) }));
    await user.click(screen.getByRole("button", next("describe")));
    expect(await screen.findByRole("heading", { level: 2, name: t.stDescribe })).toBeInTheDocument();
    await user.click(screen.getByRole("button", next("location")));
    expect(await screen.findByText(t.errTitleMin)).toBeInTheDocument();
    expect(screen.getByText(t.errDescMin)).toBeInTheDocument();
  });

  it("warns when the quick-start text contains a phone number", async () => {
    const user = userEvent.setup();
    setup();
    await user.type(screen.getByRole("textbox", { name: t.rpQuickTitle }), "call 01712345678");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("signed out, Create draft explains that the AI draft needs sign-in instead of calling the service", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<ToastProvider><ReportForm t={t} lang="bn" constituencyId="sample" signedIn={false} /></ToastProvider>);
    await user.type(screen.getByRole("textbox", { name: t.rpQuickTitle }), "রাস্তায় বড় গর্ত");
    await user.click(screen.getByRole("button", { name: t.draft }));
    expect(await screen.findByText(t.rpDraftSignIn)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.rpDraftSignInGo })).toHaveAttribute("href", expect.stringContaining("/login"));
    expect(fetchSpy).not.toHaveBeenCalledWith("/api/v1/ai/intake", expect.anything());
    fetchSpy.mockRestore();
    localStorage.removeItem(DRAFT_KEY);
  });

  it("preselects the category chosen on a home tile, and a saved draft wins over it", async () => {
    localStorage.removeItem(DRAFT_KEY);
    const { unmount } = render(<ToastProvider><ReportForm t={t} lang="bn" constituencyId="sample" initialCategory="water" /></ToastProvider>);
    await waitFor(() => expect(screen.getByRole("radio", { name: new RegExp(t.cats.water) })).toBeChecked());
    unmount();
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ quick: "", values: { category: "drainage", title: "", description: "", area: "" }, ai: [], edited: [], step: 0 }));
    render(<ToastProvider><ReportForm t={t} lang="bn" constituencyId="sample" initialCategory="water" /></ToastProvider>);
    await waitFor(() => expect(screen.getByRole("radio", { name: new RegExp(t.cats.drainage) })).toBeChecked());
    expect(screen.getByRole("radio", { name: new RegExp(t.cats.water) })).not.toBeChecked();
    localStorage.removeItem(DRAFT_KEY);
  });

  it("recovers an interrupted draft and offers to discard it", async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ quick: "", values: { category: "drainage", title: "নর্দমা বন্ধ", description: "", area: "" }, ai: [], edited: [], step: 1 }));
    setup();
    expect(await screen.findByText(t.draftRestored)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(new RegExp(t.fTitle))).toHaveValue("নর্দমা বন্ধ"));
  });
});
