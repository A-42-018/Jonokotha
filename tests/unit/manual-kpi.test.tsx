import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KpiBaselinePanel } from "@/components/admin/console/AdminPilot";
import { ToastProvider } from "@/components/ui/Toast";
import { checkManualKpi, type ManualKpiInput } from "@/lib/admin-pilot-api";
import { dict } from "@/lib/i18n";

const t = dict.bn;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
afterEach(() => { vi.unstubAllGlobals(); });
function stub(routes: Record<string, (b?: unknown) => Response>) {
  const calls: { key: string; body?: unknown }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(url).replace("/api/v1", "").split("?")[0]}`;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ key, body });
    const r = routes[key];
    return r ? r(body) : json(404, { code: "not_found" });
  }));
  return calls;
}
const good: ManualKpiInput = { area: "dhaka-1", metric: "citizen_satisfaction_pct", value: "72.5", n: "40", method: "Phone survey of people who used the app", definition: "Share who said it helped", start: "2026-10-01", end: "2026-10-31" };

describe("entering a KPI value by hand (g-pilot)", () => {
  it("checks the same limits as the database", () => {
    expect(checkManualKpi(good)).toEqual([]);
    expect(checkManualKpi({ ...good, value: "101" })).toContain("value");            // a percentage never passes 100
    expect(checkManualKpi({ ...good, metric: "copilot_time_study_with_minutes", value: "101" })).toEqual([]); // minutes may
    expect(checkManualKpi({ ...good, value: "" })).toContain("value");
    expect(checkManualKpi({ ...good, n: "0" })).toContain("n");
    expect(checkManualKpi({ ...good, n: "2.5" })).toContain("n");
    expect(checkManualKpi({ ...good, method: "short" })).toContain("method");
    expect(checkManualKpi({ ...good, definition: "" })).toContain("definition");
    expect(checkManualKpi({ ...good, start: "2026-11-01" })).toContain("dates");     // start after end
    expect(checkManualKpi({ ...good, area: "X" })).toContain("area");
  });
  it("the form appears only after an area is looked up, and sends one draft to the manual route", async () => {
    const calls = stub({
      "GET /admin/kpi-baselines": () => json(200, { data: [] }),
      "POST /admin/kpi-baselines/manual": () => json(201, { data: { id: "k1", suppressed: true, status: "draft" } }),
    });
    const u = userEvent.setup();
    render(<ToastProvider><KpiBaselinePanel /></ToastProvider>);
    expect(screen.getByText(t.fpKmNeedArea)).toBeTruthy();
    expect(screen.queryByLabelText(t.fpKmValue)).toBeNull();
    await u.type(screen.getByLabelText(t.plAreaKey), "dhaka-1");
    await u.click(screen.getByRole("button", { name: t.arFind }));
    await u.type(await screen.findByLabelText(t.fpKmValue), "72.5");
    await u.type(screen.getByLabelText(t.fpKmN), "3");
    expect(screen.getByText(t.fpKmHidden)).toBeTruthy();                               // fewer than five people: told before saving
    await u.type(screen.getByLabelText(t.fpKmStart), "2026-10-01");
    await u.type(screen.getByLabelText(t.fpKmEnd), "2026-10-31");
    await u.type(screen.getByLabelText(t.fpKmMethod), "Phone survey of people who used the app");
    await u.type(screen.getByLabelText(t.fpKmDefinition), "Share who said it helped");
    await u.click(screen.getByRole("button", { name: t.fpKmSave }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /admin/kpi-baselines/manual")?.body).toEqual({
      constituency: "dhaka-1", metric: "citizen_satisfaction_pct", value: 72.5, n: 3, method: "Phone survey of people who used the app", definition: "Share who said it helped", period_start: "2026-10-01", period_end: "2026-10-31" }));
    expect(calls.some((c) => c.key.includes("/publish"))).toBe(false);                 // saving never publishes
  });
  it("a wrong entry is explained and nothing is sent", async () => {
    const calls = stub({ "GET /admin/kpi-baselines": () => json(200, { data: [] }) });
    const u = userEvent.setup();
    render(<ToastProvider><KpiBaselinePanel /></ToastProvider>);
    await u.type(screen.getByLabelText(t.plAreaKey), "dhaka-1");
    await u.click(screen.getByRole("button", { name: t.arFind }));
    await u.type(await screen.findByLabelText(t.fpKmValue), "150");
    await u.click(screen.getByRole("button", { name: t.fpKmSave }));
    expect(await screen.findByText(t.fpKmBad_value)).toBeTruthy();
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
  });
});
