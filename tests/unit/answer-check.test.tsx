import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import AnswerCheck from "@/components/ask/AnswerCheck";
import AnswerSummary from "@/components/ask/AnswerSummary";
import QueryProvider from "@/components/QueryProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { summaryVisible, type AnswerSummary as Sum } from "@/lib/answer-check-api";
import { getAnswerCheckSummary } from "@/lib/answer-check";
import { json, stub } from "./helpers-r11";

afterEach(() => { vi.unstubAllGlobals(); });

const sum = (over: Partial<Sum> = {}): Sum => ({ shown: true, replies: 12, yes_count: 7, no_count: 3, not_yet_count: 2, first_at: "2026-11-01T00:00:00Z", last_at: "2026-12-01T00:00:00Z", label: "reported_by_citizens", ...over });

describe("answer check (WP 3)", () => {
  it("a hidden group is never shown as zero", () => {
    expect(summaryVisible(sum())).toBe(true);
    expect(summaryVisible(sum({ shown: false, replies: null, yes_count: null, no_count: null, not_yet_count: null, first_at: null, last_at: null }))).toBe(false);
    expect(summaryVisible(sum({ yes_count: null }))).toBe(false);
  });
  it("the asker picks an answer and it is sent once", async () => {
    let mine: string | null = null;
    const calls = stub({
      "GET /questions/Q-1/answer-check": () => json(200, { data: { answer: mine } }),
      "POST /questions/Q-1/answer-check": (b) => { mine = (b as { answer: string }).answer; return json(200, { data: { ref: "Q-1", answer: mine } }); },
    });
    render(<QueryProvider><ToastProvider><AnswerCheck refId="Q-1" /></ToastProvider></QueryProvider>);
    await userEvent.click(await screen.findByRole("button", { name: "না, পাইনি" }));
    await waitFor(() => expect(calls.filter((c) => c.key === "POST /questions/Q-1/answer-check").map((c) => c.body)).toEqual([{ answer: "no" }]));
    expect(await screen.findByText(/আপনার উত্তর: না, পাইনি/)).toBeTruthy();
  });
  it("the public total shows the replies and dates, or says it is hidden under 10", async () => {
    stub({ "GET /answer-check": () => json(200, { data: sum() }) });
    const a = render(<QueryProvider><AnswerSummary constituency="dhaka-1" /></QueryProvider>);
    expect(await screen.findByText(/১২ জনের মধ্যে ৭ জন হ্যাঁ/)).toBeTruthy();
    a.unmount();
    stub({ "GET /answer-check": () => json(200, { data: sum({ shown: false, replies: null, yes_count: null, no_count: null, not_yet_count: null, first_at: null, last_at: null }) }) });
    render(<QueryProvider><AnswerSummary constituency="dhaka-1" /></QueryProvider>);
    expect(await screen.findByText(/১০ জনের কম উত্তর দিয়েছেন/)).toBeTruthy();
    expect(screen.queryByText(/জন হ্যাঁ/)).toBeNull();
  });
  it("the service returns a hidden summary when the area has no answers", async () => {
    const b: Record<string, unknown> = {}; for (const m of ["select", "eq"]) b[m] = () => b; b.maybeSingle = async () => ({ data: null, error: null });
    const r = await getAnswerCheckSummary({ sb: { from: () => b }, url: new URL("http://x/api/v1/answer-check?constituency=dhaka-1"), params: {} } as never);
    expect(r.data).toMatchObject({ shown: false, replies: null, label: "reported_by_citizens" });
  });
});
