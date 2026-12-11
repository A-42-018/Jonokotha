import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import CommitmentDetail from "@/components/tracker/CommitmentDetail";
import CommitmentsList from "@/components/tracker/CommitmentsList";
import { dict } from "@/lib/i18n";

const t = dict.bn;
const answer = (data: unknown) => vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(JSON.stringify({ data }), { status: 200 })));
afterEach(() => { vi.unstubAllGlobals(); });

const commitment = {
  ref: "CM-1", constituency_key: "demo-1", title: "বাতি মেরামত", description: null, status: "delivered", due_date: "2026-11-20", published_at: null,
  updated_at: "2026-11-10T06:00:00Z", announcement_ref: null, project_ref: null, idea_ref: null, label: "office_commitment",
};
const step = (from: string | null, to: string, day: string) => ({ from_status: from, to_status: to, note: null, evidence_url: null, evidence_text: null, created_at: `${day}T06:00:00Z` });

describe("commitment count tiles", () => {
  it("a status nobody has says so instead of showing an empty page", async () => {
    answer([commitment]);
    const u = userEvent.setup();
    render(<CommitmentsList constituency="demo-1" />);
    await u.click(await screen.findByRole("button", { name: new RegExp(t.tkSt_dropped) }));
    expect(screen.getByText(t.ctrNone)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "বাতি মেরামত" })).toBeNull();
  });
});

describe("one commitment", () => {
  it("lists the history newest first and dates the delivery from the office's own record", async () => {
    answer({ ...commitment, history: [step(null, "planned", "2026-10-01"), step("planned", "in_progress", "2026-10-15"), step("in_progress", "delivered", "2026-11-10")] });
    render(<CommitmentDetail refId="CM-1" />);
    const items = within(await screen.findByRole("list")).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent(`${t.tkSt_in_progress} থেকে ${t.tkSt_delivered}`);
    expect(items[2]).toHaveTextContent(t.tkStart);
    expect(screen.getByText(/পূরণ হয়েছে বলে জানানো: ১০ নভেম্বর ২০২৬/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.shareLink })).toBeInTheDocument();
  });
});
