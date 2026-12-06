import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import { KpiBaselinePanel, PilotPanel } from "@/components/admin/console/AdminPilot";
import { checkBudget, checkCost, checkSite } from "@/lib/admin-pilot-api";
import { adminSections } from "@/lib/admin-sections";
import { dict } from "@/lib/i18n";

const t = dict.bn;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
afterEach(() => { vi.unstubAllGlobals(); });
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
const ui = (n: React.ReactNode) => render(<ToastProvider>{n}</ToastProvider>);
const EMPTY_PILOT = { data: { sites: [], budget: [], cost_report: { month: "2026-12-01", generated_at: "2026-12-07T00:00:00Z", active_pilot_sites: 0, lines: [], total_budget_usd: 0, total_actual_usd: 0, actual_per_site_usd: null, unbudgeted_lines: [] } } };

describe("pilot, cost and KPI screens (WP 16 c)", () => {
  it("the page is in the admin menu", () => {
    expect(adminSections(t).some((s) => s.href === "/admin/pilot")).toBe(true);
  });

  it("empty data says so and shows no figure and no per-site cost", async () => {
    stub({ "GET /admin/pilot": () => json(200, EMPTY_PILOT), "GET /categories": () => json(200, { data: [] }) });
    ui(<PilotPanel />);
    expect((await screen.findAllByText(t.plSitesEmpty)).length).toBeGreaterThan(0);
    expect((await screen.findAllByText(t.plBudgetEmpty)).length).toBeGreaterThan(0);
    expect(screen.queryByText(new RegExp(t.plPerSite))).toBeNull();
    expect(screen.queryByText(new RegExp(t.plTotal))).toBeNull();
  });

  it("shows server numbers, marks an over-budget line, and never sends a negative cost", async () => {
    const calls = stub({
      "GET /admin/pilot": () => json(200, { data: { ...EMPTY_PILOT.data, cost_report: { ...EMPTY_PILOT.data.cost_report, active_pilot_sites: 1, lines: [{ line: "ai_inference", budget_usd: 10, actual_usd: 14, variance_usd: 4, over_budget: true }], total_budget_usd: 10, total_actual_usd: 14, actual_per_site_usd: 14 } } }),
      "GET /categories": () => json(200, { data: [] }),
      "POST /admin/pilot/costs": () => json(201, { data: {} }),
    });
    const u = userEvent.setup();
    ui(<PilotPanel />);
    expect((await screen.findAllByText(new RegExp(t.plOver))).length).toBeGreaterThan(0);
    await u.type(screen.getByLabelText(t.plAmountUsd), "-5");
    await u.click(screen.getByRole("button", { name: t.plRecord }));
    expect(calls.filter((c) => c.key.startsWith("POST"))).toHaveLength(0);
    const amt = screen.getByLabelText(t.plAmountUsd);
    await u.clear(amt); await u.type(amt, "12.5");
    await u.click(screen.getByRole("button", { name: t.plRecord }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /admin/pilot/costs")).toBeTruthy());
    expect(calls.find((c) => c.key === "POST /admin/pilot/costs")?.body).toMatchObject({ line: "hosting_app", amount_usd: 12.5 });
  });

  it("form checks mirror the database rules", () => {
    const site = { constituency: "dhaka-1", status: "live" as const, categories: [], support: "", escalation: "", verified: "", starts: "", notes: "" };
    expect(checkSite(site)).toEqual(["live"]);
    expect(checkSite({ ...site, status: "planning", constituency: "Bad Key" })).toEqual(["area"]);
    expect(checkBudget({ amount: "", basis: "abc" })).toEqual(["amount", "basis"]);
    expect(checkCost({ month: "2026-13-40", amount: "1" })).toEqual(["month"]);
  });

  it("KPI drafts: empty area says no data; publishing asks first", async () => {
    const calls = stub({
      "GET /admin/kpi-baselines": () => json(200, { data: [{ metric_key: "received", value: null, n: null, suppressed: true, period_start: "2026-11-07", period_end: "2026-12-07", definition: "Issues received in the period", method: "computed", source: "computed", status: "draft", published_at: null }] }),
      "POST /admin/kpi-baselines/publish": () => json(200, { data: {} }),
    });
    const u = userEvent.setup();
    ui(<KpiBaselinePanel />);
    await u.type(screen.getByLabelText(t.plAreaKey), "dhaka-1");
    await u.click(screen.getByRole("button", { name: t.arFind }));
    expect((await screen.findAllByText(t.kbHidden)).length).toBeGreaterThan(0); // a suppressed small group is never shown as a number
    await u.click(screen.getByRole("button", { name: t.kbPublish }));
    expect(calls.filter((c) => c.key.startsWith("POST"))).toHaveLength(0);
    await u.click(screen.getByRole("button", { name: t.apConfirm }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /admin/kpi-baselines/publish")?.body).toEqual({ constituency: "dhaka-1", period_end: "2026-12-07" }));
  });
});
