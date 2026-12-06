import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import { EnforcementPanel, FlagsPanel, IntegrationsPanel, SlaPanel } from "@/components/admin/console/AdminPanels";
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
const CATS = [{ slug: "roads", name_bn: "রাস্তাঘাট", name_en: "Roads", default_priority: "normal", is_active: true, service_code: "JK-ROADS", parent: null }];

describe("reply-time targets (WP 16 b)", () => {
  it("lists the real targets, says they are not promises, and saves an edit for one category", async () => {
    const calls = stub({
      "GET /admin/sla-policies": () => json(200, { data: [{ id: "p1", ack_target_hours: 72, update_target_hours: 168, note: "Pilot default", constituency: null, category: null }] }),
      "GET /categories": () => json(200, { data: CATS }),
      "POST /admin/sla-policies": () => json(200, { data: {} }),
    });
    const u = userEvent.setup();
    render(<SlaPanel />);
    expect(screen.getByText(t.apSlaNotPromise)).toBeInTheDocument();
    expect((await screen.findAllByText("Pilot default")).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByRole("option", { name: /Roads/ })).toBeInTheDocument());
    await u.selectOptions(screen.getByLabelText(t.apSlaCategory), "roads");
    const ack = screen.getByLabelText(new RegExp(t.apSlaAck));
    await u.clear(ack); await u.type(ack, "24");
    const upd = screen.getByLabelText(new RegExp(t.apSlaUpd));
    await u.clear(upd); await u.type(upd, "72");
    await u.click(screen.getByRole("button", { name: t.acUserSave }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /admin/sla-policies")).toBeTruthy());
    expect(calls.find((c) => c.key === "POST /admin/sla-policies")?.body).toEqual({ category: "roads", ack_target_hours: 24, update_target_hours: 72 });
  });
  it("does not send an out-of-range number", async () => {
    const calls = stub({ "GET /admin/sla-policies": () => json(200, { data: [] }), "GET /categories": () => json(200, { data: CATS }) });
    const u = userEvent.setup();
    render(<SlaPanel />);
    expect(await screen.findByText(t.apSlaEmpty)).toBeInTheDocument(); // "no target yet" is said, nothing invented
    const ack = screen.getByLabelText(new RegExp(t.apSlaAck));
    await u.clear(ack); await u.type(ack, "0");
    await u.click(screen.getByRole("button", { name: t.acUserSave }));
    expect(screen.getByText(t.apSlaAckBad)).toBeInTheDocument();
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
  });
});

describe("feature switches (WP 16 b)", () => {
  const FLAGS = [{ key: "polls", enabled: false, data_status: "planned", description: null, updated_at: "2026-12-01T00:00:00Z" }];
  it("shows the list first; a change needs a second tap and then posts", async () => {
    const calls = stub({ "GET /admin/feature-flags": () => json(200, { data: FLAGS }), "POST /admin/feature-flags": () => json(200, { data: {} }) });
    const u = userEvent.setup();
    render(<FlagsPanel />);
    await u.click((await screen.findAllByRole("button", { name: t.apTurnOn }))[0]);
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
    await u.click(screen.getAllByRole("button", { name: t.apConfirm })[0]);
    await waitFor(() => expect(calls.find((c) => c.key === "POST /admin/feature-flags")?.body).toEqual({ key: "polls", enabled: true }));
  });
  it("cancelling sends nothing", async () => {
    const calls = stub({ "GET /admin/feature-flags": () => json(200, { data: FLAGS }) });
    const u = userEvent.setup();
    render(<FlagsPanel />);
    await u.click((await screen.findAllByRole("button", { name: t.apTurnOn }))[0]);
    await u.click(screen.getAllByRole("button", { name: t.apCancel })[0]);
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
  });
});

describe("integrations status (WP 16 b)", () => {
  it("shows whether a key is set, never a key, and has no control", async () => {
    stub({ "GET /admin/integrations": () => json(200, { data: [
      { provider: "anthropic", kind: "ai", enabled: true, note: null, updated_at: "2026-12-01T00:00:00Z", key_present: true },
      { provider: "sms", kind: "sms", enabled: false, note: null, updated_at: "2026-12-01T00:00:00Z", key_present: false },
      { provider: "maplibre", kind: "map", enabled: true, note: null, updated_at: "2026-12-01T00:00:00Z", key_present: null },
    ] }) });
    const { container } = render(<IntegrationsPanel />);
    await screen.findAllByText("anthropic");
    expect(screen.getAllByText(t.apIntKeySet).length).toBeGreaterThan(0);
    expect(screen.getAllByText(t.apIntKeyMissing).length).toBeGreaterThan(0);
    expect(screen.getAllByText(t.apIntNoKey).length).toBeGreaterThan(0);
    expect(container.querySelectorAll("button, input, select, textarea")).toHaveLength(0);
  });
});

describe("two-step switch panel (WP 16 a)", () => {
  const S = { enforced: false, active_admins: 2, admins_with_authenticator: 1, my_recovery_codes: 0, my_session_two_step: true };
  it("explains why it cannot be turned on without recovery codes, and offers no button", async () => {
    stub({ "GET /admin/mfa": () => json(200, { data: S }) });
    render(<EnforcementPanel />);
    expect(await screen.findByText(t.apMfaBlock_codes)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.apMfaTurnOn })).toBeNull();
  });
  it("turns it on only with a reason and a confirmation", async () => {
    const calls = stub({ "GET /admin/mfa": () => json(200, { data: { ...S, my_recovery_codes: 10 } }), "POST /admin/mfa": () => json(200, { data: { enforced: true } }) });
    const u = userEvent.setup();
    render(<EnforcementPanel />);
    await u.click(await screen.findByRole("button", { name: t.apMfaTurnOn }));
    expect(screen.getByText(t.acNeedReason)).toBeInTheDocument();
    await u.type(screen.getByLabelText(t.acUserReason), "পরীক্ষা শেষ, চালু করছি");
    await u.click(screen.getByRole("button", { name: t.apMfaTurnOn }));
    const box = screen.getByRole("group", { name: t.apMfaConfirm });
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
    await u.click(within(box).getByRole("button", { name: t.apConfirm }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /admin/mfa")?.body).toEqual({ enabled: true, reason: "পরীক্ষা শেষ, চালু করছি" }));
  });
  it("shows the database's refusal when the last usable admin would be locked out", async () => {
    stub({ "GET /admin/mfa": () => json(200, { data: { ...S, my_recovery_codes: 10 } }), "POST /admin/mfa": () => json(409, { code: "rule_not_met", field_errors: { _: "no_usable_admin" } }) });
    const u = userEvent.setup();
    render(<ToastProvider><EnforcementPanel /></ToastProvider>);
    await u.type(await screen.findByLabelText(t.acUserReason), "পরীক্ষা শেষ, চালু");
    await u.click(screen.getByRole("button", { name: t.apMfaTurnOn }));
    await u.click(within(screen.getByRole("group", { name: t.apMfaConfirm })).getByRole("button", { name: t.apConfirm }));
    expect(await screen.findByText(t.apMfaBlock_noAdmin)).toBeInTheDocument();
  });
});

describe("registry hygiene (WP 16 e, my part)", () => {
  it("the admin flags I finished are gone from the planned registry", () => {
    for (const k of ["adminSla", "adminCategories", "adminFlags", "adminIntegrations", "mfaRecoveryCodes"]) expect(Object.keys(FEATURES)).not.toContain(k);
  });
});

describe("user list and security alerts (WP 16 b)", () => {
  it("lists accounts without any email column and filters by role through the server", async () => {
    const seen: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      seen.push(String(url));
      return json(200, { data: [{ id: "11111111-1111-4111-8111-111111111111", display_name: "Rahim", role: "staff", account_status: "active", created_at: "2026-12-01T00:00:00Z", office_roles: ["office_manager"] }] });
    }));
    const { UserListPanel } = await import("@/components/admin/console/AdminPanels");
    const u = userEvent.setup();
    render(<UserListPanel />);
    expect((await screen.findAllByText("Rahim")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/@/)).toBeNull();
    await u.selectOptions(screen.getByLabelText(t.acUserRole), "admin");
    await waitFor(() => expect(seen.some((s) => s.includes("role=admin"))).toBe(true));
  });
  it("shows counts and the latest events, and says so when there are none", async () => {
    stub({ "GET /admin/security-events": () => json(200, { data: { summary: { auth_failure: 3 }, events: [] } }) });
    const { AlertsPanel } = await import("@/components/admin/console/AdminPanels");
    render(<AlertsPanel />);
    expect(await screen.findByText(t.apAlEmpty)).toBeInTheDocument();
    expect(screen.getByText(/৩/)).toBeInTheDocument();
  });
});
