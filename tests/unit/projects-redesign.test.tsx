import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProjectsList from "@/components/projects/ProjectsList";
import { dict } from "@/lib/i18n";

const t = dict.bn;
afterEach(() => { vi.unstubAllGlobals(); });

const proj = (ref: string, title: string, status: string) => ({
  ref, constituency_key: "demo-1", title, description: null, status, budget_text: null, start_date: null, expected_end_date: null,
  source_url: null, source_checked_at: null, updated_at: "2026-10-10T00:00:00Z",
});

describe("project status filter", () => {
  it("offers only the statuses that exist, with counts, and narrows the list", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [
      proj("PR-1", "সেতু", "in_progress"), proj("PR-2", "রাস্তা", "in_progress"), proj("PR-3", "নলকূপ", "completed"),
    ] }), { status: 200 })));
    const u = userEvent.setup();
    render(<ProjectsList constituency="demo-1" />);
    expect(await screen.findByRole("radio", { name: `${t.pjrAll} (৩)` })).toBeChecked();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    await u.click(screen.getByRole("radio", { name: `${t.pjSt_completed} (১)` }));
    expect(screen.getByRole("heading", { name: "নলকূপ" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "সেতু" })).toBeNull();
  });
});
