import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import CaseTable from "@/components/office/CaseTable";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import { NO_SIGNALS } from "@/lib/office-queue";
import type { CaseRecord } from "@/lib/types";

const t = dict.bn;
const mk = (ref: string, title: string, day: number): CaseRecord => ({ ref, title, category: "roads", description: "d", area: "ক", constituencyId: "demo-1", status: "received", createdAt: `2026-11-0${day}T00:00:00Z`, timeline: [], ai: { summary: "", similarRefs: [], agencyId: "a", confidence: 0.5 } });
const cases = [mk("JK-1", "পুরোনো সমস্যা", 1), mk("JK-2", "নতুন সমস্যা", 2)];
const suggestion = (level: string, reason: string) => ({ level, reason, facts: { danger_words: [], people_at_risk: "", affected: "", evidence: "" }, emergency: false, decision: "pending", finalLevel: null, sortedAt: "2026-12-12T00:00:00Z", decidedAt: null, stale: false });
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const view = (aiSort = { constituency: "demo-1", canSort: true, canDecide: true }) =>
  render(<ToastProvider><CaseTable cases={cases} signals={{ ...NO_SIGNALS, ai: { items: {}, lastRun: null } }} aiSort={aiSort} /></ToastProvider>);
const order = () => screen.getAllByRole("row").slice(1).map((r) => (/JK-\d/.exec(r.textContent ?? "") ?? [""])[0]);

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { vi.unstubAllGlobals(); document.cookie = "jk_demo=; path=/; max-age=0"; });
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("the queue's AI button", () => {
  it("calls nothing until it is pressed: not on opening, sorting or filtering", async () => {
    const user = userEvent.setup();
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    view();
    await user.selectOptions(screen.getByLabelText(t.q15SortLabel), "serious");
    await user.type(screen.getByLabelText(t.odSearch), "নতুন");
    await user.clear(screen.getByLabelText(t.odSearch));
    expect(screen.getByRole("button", { name: t.aisButton })).toBeTruthy();
    expect(screen.queryByLabelText(t.aisFilter)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });

  it("is not there when the switch is off, and offers no button to someone who may not sort", () => {
    const { unmount } = render(<ToastProvider><CaseTable cases={cases} /></ToastProvider>);
    expect(screen.queryByRole("button", { name: t.aisButton })).toBeNull();
    unmount();
    view({ constituency: "demo-1", canSort: false, canDecide: false });
    expect(screen.queryByRole("button", { name: t.aisButton })).toBeNull();
    expect(screen.getByText(t.aisOnlyManagers)).toBeTruthy();
  });

  it("one press, one request; critical first with the reason on the row; staff can accept", async () => {
    const user = userEvent.setup();
    const f = vi.fn(async (url: string) => url.endsWith("/decision")
      ? json({ data: { decision: "accepted", final_level: null, decided_at: "2026-12-12T01:00:00Z" } })
      : json({ data: { sorted: 2, left: 0, items: { "JK-1": suggestion("urgent", "বিপদ আছে।"), "JK-2": suggestion("low", "ছোট কাজ।") }, lastRun: { at: "2026-12-12T00:00:00Z", saved: 2, model: "m" } } }));
    vi.stubGlobal("fetch", f);
    view();
    expect(order()).toEqual(["JK-2", "JK-1"]);
    await user.click(screen.getByRole("button", { name: t.aisButton }));
    await screen.findByText("বিপদ আছে।");
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][0]).toBe("/api/v1/office/ai-sort");
    expect(order()).toEqual(["JK-1", "JK-2"]);
    await user.selectOptions(screen.getByLabelText(t.aisFilter), "critical");
    expect(order()).toEqual(["JK-1"]);
    await user.click(screen.getByRole("button", { name: t.aisAccept, hidden: true }));
    await screen.findByText(t.aisBadgeAccepted.replace("{level}", t.aisLevel_urgent));
    expect(f.mock.calls[1][0]).toBe("/api/v1/office/ai-sort/JK-1/decision");
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("a failure shows plain words and keeps the order", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn(async () => json({ code: "unavailable", field_errors: { _: "timeout" } }, 503)));
    view();
    await user.click(screen.getByRole("button", { name: t.aisButton }));
    await screen.findByText(t.aisErr_timeout);
    expect(order()).toEqual(["JK-2", "JK-1"]);
    expect(screen.queryByLabelText(t.aisFilter)).toBeNull();
  });

  it("demo mode shows a labelled sample and sends nothing", async () => {
    const user = userEvent.setup();
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    document.cookie = "jk_demo=1; path=/";
    view();
    await user.click(screen.getByRole("button", { name: t.aisButton }));
    const table = await screen.findByRole("table");
    await within(table).findAllByText(new RegExp(t.aisBadgeSample.replace("{level}", "")));
    await user.click(screen.getAllByRole("button", { name: t.aisIgnore, hidden: true })[0]);
    await within(table).findByText(t.aisBadgeIgnored);
    expect(f).not.toHaveBeenCalled();
  });
});
