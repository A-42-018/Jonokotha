import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ConsultationsList from "@/components/consult/ConsultationsList";
import { PbDetail } from "@/components/r2/Pb";
import AreaFigures from "@/components/transparency/AreaFigures";
import { json, stub } from "./helpers-r11";

afterEach(() => { vi.unstubAllGlobals(); });

const option = (id: string, title: string, cost: number) => ({ id, position: 1, title, description: null, cost, approvals: null, funded: null });
const cycle = { ref: "PB-1", constituency_key: "demo-1", title: "পাড়ার বাজেট", description: null, fiscal_year: "2026-27", budget_amount: 100000, currency: "BDT", pledge: "আমরা ফল মানব।", max_choices: 2, status: "open", closes_at: "2026-12-30T10:00:00Z", participants: null, result_valid: null, followed_result: null, deviation_reason: null, budget_source_ref: null, is_sample: false, options: [option("o1", "বাতি", 40000), option("o2", "নালা", 80000)], my_ballot: null };

describe("redesigned budget vote", () => {
  it("adds up the picked works as you tick them, and says a vote over the budget still counts", async () => {
    stub({ "GET /participatory-budgets/PB-1": () => json(200, { data: cycle }) });
    render(<PbDetail refId="PB-1" signedIn />);
    expect(await screen.findByRole("heading", { level: 1, name: "পাড়ার বাজেট" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: /বাতি/ }));
    expect(screen.getByText("বাজেটে আরও ৳ ৬০,০০০ বাকি থাকে।")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: /নালা/ }));
    expect(screen.getByText(/খরচ বাজেটের চেয়ে বেশি। তবু ভোট দেওয়া যাবে/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "আমার ভোট জমা দিন" })).toBeEnabled();
  });
});

describe("redesigned consultations list", () => {
  it("filters by state, and a published one links straight to its result", async () => {
    const item = (ref: string, status: string, question: string) => ({ ref, question, description: null, status, closes_at: null, statement_count: 3, participant_count: 9 });
    stub({ "GET /consultations": () => json(200, { data: [item("CN-1", "open", "চলমান প্রশ্ন"), item("CN-2", "reported", "শেষের প্রশ্ন")] }) });
    render(<ConsultationsList constituency="demo-1" />);
    expect(await screen.findByRole("link", { name: "ফলাফল দেখুন" })).toHaveAttribute("href", "/consultations/CN-2/report");
    await userEvent.click(screen.getByRole("radio", { name: "চলছে (১)" }));
    expect(screen.getByText("চলমান প্রশ্ন")).toBeInTheDocument();
    expect(screen.queryByText("শেষের প্রশ্ন")).toBeNull();
  });
});

describe("transparency figures", () => {
  it("shows the office's response numbers with their period and no ranking", async () => {
    stub({ "GET /constituencies/demo-1/responsiveness": () => json(200, { data: { constituency: "demo-1", is_sample: false, from: "2026-11-01", to: "2026-11-30", received: 40, answered: 30, pending: 10, median_hours_to_first_response: 5, method_url: "/mp/method", note: "n" } }) });
    render(<AreaFigures constituency="demo-1" />);
    expect(await screen.findByText("৪০টি")).toBeInTheDocument();
    expect(screen.getByText("জানানো সমস্যার ৭৫%")).toBeInTheDocument();
    expect(screen.getByText("৫ ঘণ্টা")).toBeInTheDocument();
    expect(screen.getByText(/তুলনা বা ক্রম করা হয় না/)).toBeInTheDocument();
  });
});
