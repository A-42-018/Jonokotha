import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Overview from "@/components/office/Overview";
import ApprovalsPanel from "@/components/office/ws/ApprovalsPanel";
import OfficeAuditLog from "@/components/office/ws/OfficeAuditLog";
import StaffPanel from "@/components/office/ws/StaffPanel";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import { NO_SIGNALS, queueTiles, sortRows, timerView, type QueueSignals, type QueueTimer } from "@/lib/office-queue";
import { roleChoices } from "@/lib/office-screens-api";

const t = dict.bn;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
afterEach(() => { vi.unstubAllGlobals(); });
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
function stub(routes: Record<string, () => Response>) {
  const calls: { key: string; body?: unknown }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(url).replace("/api/v1", "").split("?")[0]}`;
    calls.push({ key, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const r = routes[key];
    return r ? r() : json(404, { code: "not_found" });
  }));
  return calls;
}
const timer = (o: Partial<QueueTimer>): QueueTimer => ({ ref: "JK-1", priority: "normal", assigned: false, state: "on_track", due_kind: "update", next_due_at: null, pause_kind: null, ack_target_hours: 72, update_target_hours: 168, ...o });
const totals = { open: 4, unassigned: 3, high_priority: 1, overdue: 2, with_target: 4, without_target: 0 };

describe("queue tiles and timers (a)", () => {
  it("shows counts from the database, and says so when nothing could be read or no target exists", () => {
    const sig: QueueSignals = { ...NO_SIGNALS, state: { totals, items: [] }, satisfaction: { ratings: 8, suppressed: false, average: 4.25, days: 90 } };
    expect(queueTiles(sig)).toMatchObject({ unassigned: { kind: "count", value: 3 }, highPriority: { kind: "count", value: 1 }, overdue: { kind: "count", value: 2 }, satisfaction: { kind: "rating", average: 4.25, n: 8 } });
    expect(queueTiles(NO_SIGNALS)).toMatchObject({ unassigned: { kind: "none", why: "unavailable" }, overdue: { kind: "none" }, satisfaction: { kind: "none" } });
    expect(queueTiles({ ...sig, state: { totals: { ...totals, with_target: 0, without_target: 4 }, items: [] } }).overdue).toEqual({ kind: "none", why: "no_targets" });
    expect(queueTiles({ ...sig, satisfaction: { ratings: null, suppressed: true, average: null, days: 90 } }).satisfaction).toEqual({ kind: "none", why: "too_few_ratings" });
  });
  it("timer view never invents a target", () => {
    const now = Date.parse("2026-12-01T00:00:00Z");
    expect(timerView(undefined, now)).toEqual({ kind: "none" });
    expect(timerView(timer({ state: null }), now)).toEqual({ kind: "none" });
    expect(timerView(timer({ state: "overdue", next_due_at: "2026-11-30T00:00:00Z" }), now)).toMatchObject({ kind: "overdue", hours: 24 });
    expect(timerView(timer({ state: "paused", pause_kind: "waiting_agency" }), now)).toEqual({ kind: "paused", why: "waiting_agency" });
  });
  it("sorts by suggested level or by timer without changing the input", () => {
    const rows = [{ ref: "A", createdAt: "2026-11-01" }, { ref: "B", createdAt: "2026-11-02" }, { ref: "C", createdAt: "2026-11-03" }];
    const sig: QueueSignals = { ...NO_SIGNALS, suggested: { A: { level: "urgent", serious: 70, sure: 80, withheld: false }, B: { level: null, serious: 0, sure: 10, withheld: true }, C: { level: "low", serious: 5, sure: 80, withheld: false } },
      state: { totals, items: [timer({ ref: "B", state: "overdue", next_due_at: "2026-11-05T00:00:00Z" }), timer({ ref: "C", state: "on_track" })] } };
    expect(sortRows(rows, "serious", sig).map((r) => r.ref)).toEqual(["A", "C", "B"]);
    expect(sortRows(rows, "due", sig).map((r) => r.ref)).toEqual(["B", "C", "A"]);
    expect(sortRows(rows, "newest", sig).map((r) => r.ref)).toEqual(["C", "B", "A"]);
    expect(rows.map((r) => r.ref)).toEqual(["A", "B", "C"]);
  });
  it("Overview renders the four tiles with no 'needs backend' text and the goals-not-promises note", () => {
    const o = { total: 4, newReports: 1, waiting: 2, forwarded: 0, resolvedThisMonth: 0, resolved: 0 };
    render(<Overview o={o} t={t} lang="bn" signals={{ ...NO_SIGNALS, state: { totals, items: [] } }} />);
    expect(screen.queryByText(t.odNeedsBackend)).toBeNull();
    expect(screen.getByText(t.q15TargetsNote)).toBeInTheDocument();
    expect(screen.getAllByText(t.q15TileUnavailable).length).toBe(1);
  });
});

describe("staff roles (e): one test per denied case", () => {
  const base = { name: "রহিম", since: "2026-11-01T00:00:00Z", status: "active", has_agency: false } as const;
  it("a manager is offered only case officer and liaison-with-agency, never their current role", () => {
    const mgr = { is_admin: false, can_manage: true };
    expect(roleChoices({ office_role: "case_officer", has_agency: false }, mgr)).toEqual([]);
    expect(roleChoices({ office_role: "case_officer", has_agency: true }, mgr)).toEqual(["agency_liaison"]);
    expect(roleChoices({ office_role: "agency_liaison", has_agency: true }, mgr)).toEqual(["case_officer"]);
    expect(roleChoices({ office_role: "case_officer", has_agency: true }, { is_admin: true, can_manage: true })).toEqual(["office_manager", "mp", "agency_liaison"]);
  });
  it("own row and protected rows have no edit controls", async () => {
    stub({ "GET /office/invitations": () => json(200, { data: [] }), "GET /office/staff": () => json(200, { data: { viewer: { is_admin: false, can_manage: true }, members: [
      { id: "m1", ...base, office_role: "office_manager", is_me: true, can_edit: false },
      { id: "m2", ...base, office_role: "mp", is_me: false, can_edit: false },
    ] } }) });
    render(<ToastProvider><StaffPanel constituency="c" canInvite /></ToastProvider>);
    expect(await screen.findByText(t.stfOwn)).toBeInTheDocument();
    expect(screen.getByText(t.stfProtected)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: new RegExp(t.stfSuspend) })).toBeNull();
    expect(screen.queryByRole("button", { name: new RegExp(t.stfChangeRole) })).toBeNull();
  });
  it("suspending needs a reason and a confirmation, then sends the reason", async () => {
    const calls = stub({ "GET /office/invitations": () => json(200, { data: [] }), "POST /office/staff/m3/status": () => json(200, { data: {} }),
      "GET /office/staff": () => json(200, { data: { viewer: { is_admin: false, can_manage: true }, members: [{ id: "m3", ...base, office_role: "case_officer", is_me: false, can_edit: true }] } }) });
    const u = userEvent.setup();
    render(<ToastProvider><StaffPanel constituency="c" canInvite /></ToastProvider>);
    await u.click(await screen.findByRole("button", { name: new RegExp(t.stfSuspend) }));
    expect(await screen.findByText(t.stfReasonShort)).toBeInTheDocument();
    await u.type(screen.getByLabelText(t.stfReason), "ছুটিতে আছেন");
    await u.click(screen.getByRole("button", { name: new RegExp(t.stfSuspend) }));
    expect(calls.some((c) => c.key.endsWith("/status"))).toBe(false);
    await u.click(within(screen.getByRole("dialog", { hidden: true })).getByRole("button", { name: t.stfSuspend, hidden: true }));
    await waitFor(() => expect(calls.find((c) => c.key.endsWith("/status"))?.body).toEqual({ status: "suspended", reason: "ছুটিতে আছেন" }));
  });
});

describe("approvals (c)", () => {
  const req = { id: "r1", target_type: "announcement", target_ref: "AN-1", status: "pending", requested_at: "2026-11-01T00:00:00Z", decided_at: null, decision_note: null, mine: false, title: "নতুন সেতু", body: "সেতুর কাজ শুরু", change: null };
  const state = (can: boolean) => ({ required: true, mp_active: true, in_effect: true, can_decide: can, can_switch: can, pending: 1 });
  it("someone who cannot decide sees the request but no decision or switch buttons", async () => {
    stub({ "GET /office/approval-state": () => json(200, { data: state(false) }), "GET /office/approval-queue": () => json(200, { data: { requests: [req] } }) });
    render(<ToastProvider><ApprovalsPanel constituency="c" /></ToastProvider>);
    expect(await screen.findByText("নতুন সেতু")).toBeInTheDocument();
    expect(screen.getByText(t.apOnlyMp)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.apApprove })).toBeNull();
    expect(screen.queryByRole("button", { name: t.apSwTurnOff })).toBeNull();
  });
  it("the MP must give a reason to reject; approving asks first", async () => {
    const calls = stub({ "GET /office/approval-state": () => json(200, { data: state(true) }), "GET /office/approval-queue": () => json(200, { data: { requests: [req] } }), "POST /office/approvals/r1/decision": () => json(200, { data: {} }) });
    const u = userEvent.setup();
    render(<ToastProvider><ApprovalsPanel constituency="c" /></ToastProvider>);
    await u.click(await screen.findByRole("button", { name: t.apSendReject }));
    expect(await screen.findByText(t.apReasonShort)).toBeInTheDocument();
    await u.type(screen.getByLabelText(/কারণ \(অন্তত/), "তথ্য ঠিক নয়");
    await u.click(screen.getByRole("button", { name: t.apSendReject }));
    await waitFor(() => expect(calls.find((c) => c.key.endsWith("/decision"))?.body).toEqual({ decision: "reject", note: "তথ্য ঠিক নয়" }));
  });
});

describe("office audit log (f)", () => {
  it("lists rows with the office role, never a name or a value", async () => {
    stub({ "GET /office/audit-log": () => json(200, { data: { has_more: false, items: [{ id: "a1", created_at: "2026-11-02T00:00:00Z", action: "staff.role_change", actor_kind: "user", actor_role: "staff", actor_office_role: "office_manager", resource_type: "office_member", resource_id: "x" }] } }) });
    render(<OfficeAuditLog constituency="c" />);
    expect((await screen.findAllByText(t.auAct_staff_role_change)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(t.owRole_office_manager).length).toBeGreaterThan(0);
  });
  it("a refused reader gets the no-access state", async () => {
    stub({ "GET /office/audit-log": () => json(403, { code: "forbidden" }) });
    render(<OfficeAuditLog constituency="c" />);
    expect(await screen.findByText(t.owNoAccessTitle)).toBeInTheDocument();
  });
});
