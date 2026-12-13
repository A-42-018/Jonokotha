import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ReportForm from "@/components/ReportForm";
import ReceiptView from "@/components/receipt/ReceiptView";
import { ToastProvider } from "@/components/ui/Toast";
import { exampleTexts } from "@/components/report/TryExample";
import { dict } from "@/lib/i18n";
import { DRAFT_KEY, hasPersonalNumber } from "@/lib/report";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/report" }));

const t = dict.en;
const setup = () => render(<ToastProvider><ReportForm t={t} lang="en" constituencyId="sample" /></ToastProvider>);
afterEach(() => { localStorage.removeItem(DRAFT_KEY); document.cookie = "jk_demo=; path=/; max-age=0"; });

describe("Try an example", () => {
  it("fills the box, says it is a sample and keeps it out of the saved draft", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText(t.fpExTitle));
    await user.click(screen.getByRole("button", { name: t.fpExLabel1 }));
    expect(screen.getByRole("textbox", { name: t.rpQuickTitle })).toHaveValue(t.fpExText1);
    expect(screen.getByText(t.fpExActive)).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 30));
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("goes back to a normal draft once the person writes their own words", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText(t.fpExTitle));
    await user.click(screen.getByRole("button", { name: t.fpExLabel2 }));
    await user.type(screen.getByRole("textbox", { name: t.rpQuickTitle }), " Also the pump.");
    expect(screen.queryByText(t.fpExActive)).toBeNull();
    await waitFor(() => expect(localStorage.getItem(DRAFT_KEY)).toContain("Also the pump."));
  });

  it("can be cleared, and sending is refused while the box still holds the sample", async () => {
    const user = userEvent.setup();
    document.cookie = "jk_demo=1; path=/";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    setup();
    await user.click(screen.getByText(t.fpExTitle));
    await user.click(screen.getByRole("button", { name: t.fpExLabel3 }));
    await user.click(screen.getByRole("button", { name: t.draft }));
    // The sample names no place and the demo draft invents none, so "review" stops at the place step for the person to fill it in.
    await user.click(await screen.findByRole("button", { name: t.rfToReview }));
    await user.type(await screen.findByRole("textbox", { name: t.fArea }), "Ward 3");
    await user.click(screen.getByRole("button", { name: new RegExp(t.rpContinue.replace("{step}", t.wizSteps.evidence)) }));
    await user.click(await screen.findByRole("button", { name: new RegExp(t.rpContinue.replace("{step}", t.wizSteps.review)) }));
    await user.click(await screen.findByRole("button", { name: t.submit }));
    expect(await screen.findByText(t.fpExSendBlocked)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalledWith(expect.stringContaining("/issues"), expect.anything());
    expect(screen.getByRole("textbox", { name: t.rpQuickTitle })).toHaveValue(t.fpExText3);
    await user.click(screen.getByRole("button", { name: t.fpExClear }));
    expect(screen.getByRole("textbox", { name: t.rpQuickTitle })).toHaveValue("");
    fetchSpy.mockRestore();
  });

  it("has four samples in both languages and none holds a phone or ID number", () => {
    for (const l of ["bn", "en"] as const) {
      const texts = exampleTexts(dict[l]);
      expect(texts).toHaveLength(4);
      for (const x of texts) { expect(x.length).toBeGreaterThan(20); expect(hasPersonalNumber(x)).toBe(false); }
    }
  });
});

describe("AI wording at the moment of use", () => {
  it("says what happens to the voice and to the draft text, with no retention period of our own", () => {
    setup();
    expect(screen.getByText(t.fpAiVoiceNote)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(t.fpAiDraftNote.slice(0, 30)))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.fpAiPrivacyLink })).toHaveAttribute("href", "/privacy");
    for (const l of ["bn", "en"] as const) expect(dict[l].fpAiVoiceNote + dict[l].fpAiDraftNote).not.toMatch(/\d+\s*(days?|hours?|months?|দিন|ঘণ্টা|মাস)|[০-৯]+\s*(দিন|ঘণ্টা|মাস)/);
  });
});

describe("Filing receipt print button", () => {
  const data = { ref: "JK-2026-7", filed_on: "2026-12-06", verify_url: null };
  it("is there on the sent screen panel even when no QR could be drawn", () => {
    render(<ReceiptView data={data} panel />);
    expect(screen.getByRole("button", { name: dict.bn.snPrint })).toBeInTheDocument();
  });
  it("is there with a QR link and on the plain card", () => {
    const { unmount } = render(<ReceiptView data={{ ...data, verify_url: "https://example.test/verify?x=1" }} panel />);
    expect(screen.getByRole("button", { name: dict.bn.snPrint })).toBeInTheDocument();
    unmount();
    render(<ReceiptView data={data} />);
    expect(screen.getByRole("button", { name: dict.bn.rcPrint })).toBeInTheDocument();
  });
});
