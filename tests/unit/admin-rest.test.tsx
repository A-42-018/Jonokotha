import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import { AreaRecordsPanel, DemoDataPanel, HealthDetailPanel, KnowledgeSourcesPanel } from "@/components/admin/console/AdminRest";
import { checkSource } from "@/lib/admin-rest-api";
import { FEATURES } from "@/lib/capability";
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

describe("WP 16 (b) last panels", () => {
  it("their planned flags are gone from the registry (the panels work end to end)", () => {
    for (const k of ["adminAreaRecords", "adminHealthDetail", "adminKnowledgeManage", "adminDemo"]) expect(k in FEATURES).toBe(false);
    expect("adminAppeals" in FEATURES).toBe(true); // no appeals table exists: stays planned
  });

  it("area records: finds an area and saves only the boxes that have text", async () => {
    const calls = stub({
      "GET /constituencies/search": () => json(200, { data: [{ key: "dhaka-1", name_bn: "ঢাকা-১", name_en: "Dhaka-1", district: "Dhaka", is_demo: false }] }),
      "POST /admin/constituencies/dhaka-1": () => json(200, { data: { key: "dhaka-1" } }),
    });
    const u = userEvent.setup();
    ui(<AreaRecordsPanel />);
    await u.type(screen.getByLabelText(new RegExp(t.arSearch)), "dhaka");
    await u.click(screen.getByRole("button", { name: t.arFind }));
    await u.click((await screen.findAllByRole("button", { name: t.arEdit }))[0]);
    const en = screen.getByLabelText(t.arNameEn);
    await u.clear(en); await u.type(en, "Dhaka-One");
    await u.click(screen.getByRole("button", { name: t.acUserSave }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /admin/constituencies/dhaka-1")).toBeTruthy());
    expect(calls.find((c) => c.key === "POST /admin/constituencies/dhaka-1")?.body).toEqual({ name_bn: "ঢাকা-১", name_en: "Dhaka-One", district: "Dhaka" });
  });

  it("area records: a one-letter search is not sent", async () => {
    const calls = stub({});
    const u = userEvent.setup();
    ui(<AreaRecordsPanel />);
    await u.type(screen.getByLabelText(new RegExp(t.arSearch)), "d");
    await u.click(screen.getByRole("button", { name: t.arFind }));
    expect(screen.getByText(t.arShort)).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it("health detail: shows each check as reported, a failing one as a problem", async () => {
    stub({ "GET /admin/system-health": () => json(200, { data: { ok: false, checked_at: "2026-12-07T10:00:00Z", checks: { database: { ok: true, detail: "12 ms" }, storage: { ok: false, detail: "service role not configured on this server" } } } }) });
    ui(<HealthDetailPanel />);
    expect((await screen.findAllByText("12 ms")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("service role not configured on this server").length).toBeGreaterThan(0);
    expect(screen.getAllByText(t.hdOk).length).toBeGreaterThan(0);
    expect(screen.getAllByText(t.hdProblem).length).toBeGreaterThan(0);
  });

  it("knowledge sources: a source needs name, link and licence; retiring asks first", async () => {
    expect(checkSource({ name: "ab", url: "x", license: "" })).toEqual(["name", "url", "license"]);
    const calls = stub({
      "GET /admin/knowledge-sources": () => json(200, { data: [{ id: "s1", name: "Open directory", url: "https://example.org", license_or_terms: "CC BY", collection_method: "manual", fetched_at: null, status: "active", is_demo: false }] }),
      "POST /admin/knowledge-sources": () => json(200, { data: {} }),
    });
    const u = userEvent.setup();
    ui(<KnowledgeSourcesPanel />);
    expect((await screen.findAllByText(t.ksNever)).length).toBeGreaterThan(0); // never an invented date
    await u.click(screen.getByRole("button", { name: t.ksAddGo }));
    expect(calls.filter((c) => c.key.startsWith("POST"))).toHaveLength(0);
    await u.click(screen.getAllByRole("button", { name: t.ksRetire })[0]);
    expect(calls.filter((c) => c.key.startsWith("POST"))).toHaveLength(0);
    await u.click(screen.getAllByRole("button", { name: t.apConfirm })[0]);
    await waitFor(() => expect(calls.find((c) => c.key === "POST /admin/knowledge-sources")?.body).toEqual({ action: "retire", id: "s1" }));
  });

  it("demo data: nothing is sent before the confirmation, and a refusal is told plainly", async () => {
    const calls = stub({ "POST /admin/demo-data": () => json(403, { code: "forbidden" }) });
    const u = userEvent.setup();
    ui(<DemoDataPanel />);
    await u.click(screen.getByRole("button", { name: t.ddReset }));
    expect(calls).toHaveLength(0);
    await u.click(screen.getByRole("button", { name: t.apConfirm }));
    await waitFor(() => expect(calls[0]?.body).toEqual({ action: "reset" }));
    expect(await screen.findByText(t.ddRefused)).toBeInTheDocument();
  });
});
