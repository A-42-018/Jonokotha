import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ReportForm from "@/components/ReportForm";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import { DRAFT_KEY } from "@/lib/report";
import { reviewState, sortReviewRows } from "@/lib/review-list";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/report" }));
const t = dict.en;
afterEach(() => localStorage.removeItem(DRAFT_KEY));

const base = { aiFilled: true, edited: false, basis: "likely" as const, empty: false, personal: false };

describe("reviewState", () => {
  it("is likely only when an AI model filled it and said it is fairly sure", () => {
    expect(reviewState(base)).toEqual({ state: "likely", why: null });
    expect(reviewState({ ...base, basis: "check" })).toEqual({ state: "check", why: "model_unsure" });
    expect(reviewState({ ...base, basis: "rules" })).toEqual({ state: "check", why: "rules" });
  });
  it("needs a check when empty or when it looks like a phone or ID number, even if edited", () => {
    expect(reviewState({ ...base, empty: true })).toEqual({ state: "check", why: "empty" });
    expect(reviewState({ ...base, edited: true, personal: true })).toEqual({ state: "check", why: "personal" });
  });
  it("an empty optional row is simply not checked", () => {
    expect(reviewState({ ...base, empty: true, optional: true, aiFilled: false })).toEqual({ state: "unchecked", why: null });
  });
  it("edited by the person is edited; untouched non-AI rows are not checked", () => {
    expect(reviewState({ ...base, edited: true })).toEqual({ state: "edited", why: null });
    expect(reviewState({ ...base, aiFilled: false })).toEqual({ state: "unchecked", why: null });
  });
  it("sorts rows that need a check first and keeps order within a state", () => {
    const rows = [{ k: "a", state: "unchecked" }, { k: "b", state: "likely" }, { k: "c", state: "check" }, { k: "d", state: "edited" }, { k: "e", state: "check" }] as const;
    expect(sortReviewRows(rows).map((r) => r.k)).toEqual(["c", "e", "b", "d", "a"]);
  });
});

describe("review step of the report form", () => {
  function open(extra: Record<string, unknown>) {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ quick: "", values: { category: "roads", title: "Broken road", description: "A deep hole on the main road near the market.", area: "" }, ai: ["category", "title", "description", "area"], basis: "check", edited: [], step: 4, ...extra }));
    render(<ToastProvider><ReportForm t={t} lang="en" constituencyId="sample" /></ToastProvider>);
  }
  const headings = () => screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent ?? "");

  it("puts the rows that need a check first, and says why", async () => {
    open({});
    await screen.findByText(t.fpRvLead);
    expect(screen.getAllByText(t.fpRvCheck).length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText(t.fpRvWhy_model_unsure).length).toBeGreaterThanOrEqual(1);
    // The photos row has nothing to check: it is grey and comes last of the rows.
    const order = headings();
    expect(order.findIndex((h) => h.startsWith(t.fTitle))).toBeLessThan(order.findIndex((h) => h.startsWith(t.wizSteps.evidence)));
    expect(screen.getAllByText(t.fpRvUnchecked).length).toBeGreaterThan(0);
  });
  it("shows no green pill and never says safe, even when the model is fairly sure", async () => {
    open({ basis: "likely" });
    await screen.findByText(t.fpRvLead);
    expect(screen.getAllByText(t.fpRvLikely).length).toBeGreaterThan(0);
    const body = document.body.textContent ?? "";
    expect(body).not.toMatch(/\bsafe\b/i);
    for (const pill of screen.getAllByText(t.fpRvUnchecked)) expect(pill.closest("span")?.className ?? "").not.toMatch(/success|green|leaf/);
  });
  it("marks a typed phone number as needing a check, above everything else", async () => {
    open({ values: { category: "roads", title: "Broken road", description: "Call me on 01712345678 please", area: "" }, basis: "likely" });
    await screen.findByText(t.fpRvLead);
    expect(screen.getByText(t.fpRvWhy_personal)).toBeInTheDocument();
    const first = screen.getAllByRole("heading", { level: 3 })[0];
    expect(within(first.parentElement as HTMLElement).getByText(t.fpRvCheck)).toBeInTheDocument();
  });
});
