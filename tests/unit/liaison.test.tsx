import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import LiaisonPanel from "@/components/office/ws/LiaisonPanel";
import { dict } from "@/lib/i18n";
import { noteTooShort } from "@/lib/liaison-api";

const t = dict.bn;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
afterEach(() => { vi.unstubAllGlobals(); });

function stub(routes: Record<string, () => Response>) {
  const calls: { key: string; url: string; body?: unknown }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const path = String(url).replace("/api/v1", "").split("?")[0];
    const key = `${init?.method ?? "GET"} ${path}`;
    calls.push({ key, url: String(url), body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const r = routes[key];
    return r ? r() : json(404, { code: "not_found" });
  }));
  return calls;
}

const kase = { referral_id: "11111111-1111-4111-8111-111111111111", ref: "JK-9", title: "ড্রেন বন্ধ", category: "drainage", description: "ড্রেন বন্ধ হয়ে আছে", area: "ক", constituency_key: "c", forwarded_at: "2026-11-05T00:00:00Z", acknowledged_at: null, task_status: "open", registration_status: "forwarded", external_reference: null, contact_channel: null, closure_evidence: null };
const RID = kase.referral_id;

describe("agency liaison workspace (WP 15 b)", () => {
  it("note needs ten characters", () => {
    expect(noteTooShort("ছোট")).toBe(true);
    expect(noteTooShort("কাজ শুরু হয়েছে")).toBe(false);
  });

  it("reads only the liaison's own cases, confirms receipt, saves the agency number and writes an update", async () => {
    const calls = stub({
      "GET /liaison/cases": () => json(200, { data: [kase] }),
      [`POST /liaison/referrals/${RID}/acknowledge`]: () => json(200, { data: {} }),
      [`POST /liaison/referrals/${RID}/reference`]: () => json(200, { data: {} }),
      [`POST /liaison/referrals/${RID}/updates`]: () => json(201, { data: {} }),
    });
    const u = userEvent.setup();
    render(<LiaisonPanel />);
    expect(await screen.findByRole("heading", { name: "ড্রেন বন্ধ" })).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(t.lsNotOfficial);
    expect(document.querySelectorAll("[data-planned]").length).toBe(0);
    await u.click(screen.getByRole("button", { name: new RegExp(t.lsOpenDetail) }));
    await u.click(screen.getByRole("button", { name: new RegExp(t.l15Ack) }));
    await waitFor(() => expect(calls.some((c) => c.key === `POST /liaison/referrals/${RID}/acknowledge`)).toBe(true));
    await u.click(screen.getByRole("button", { name: t.l15RefSave }));
    expect(await screen.findByText(t.l15RefNeeded)).toBeInTheDocument();
    await u.type(screen.getByLabelText(new RegExp(t.l15RefNumber)), "W-12");
    await u.click(screen.getByRole("button", { name: t.l15RefSave }));
    await waitFor(() => expect(calls.find((c) => c.key.endsWith("/reference"))?.body).toEqual({ external_reference: "W-12" }));
    await u.type(screen.getByLabelText(t.lsNote), "কাজ শুরু হয়েছে");
    await u.click(screen.getByRole("button", { name: t.lsNoteSend }));
    await waitFor(() => expect(calls.find((c) => c.key.endsWith("/updates"))?.body).toEqual({ note: "কাজ শুরু হয়েছে", public: false }));
  });

  it("closing needs evidence of 5 characters and a confirmation; nothing is sent before it", async () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
    const calls = stub({ "GET /liaison/cases": () => json(200, { data: [kase] }), [`POST /liaison/referrals/${RID}/close`]: () => json(200, { data: {} }) });
    const u = userEvent.setup();
    render(<LiaisonPanel />);
    await u.click(await screen.findByRole("button", { name: new RegExp(t.lsOpenDetail) }));
    await u.type(screen.getByLabelText(new RegExp(t.l15CloseEvidence.slice(0, 8))), "ক");
    await u.click(screen.getByRole("button", { name: t.l15CloseButton }));
    expect(await screen.findByText(t.l15CloseShort)).toBeInTheDocument();
    expect(calls.some((c) => c.key.endsWith("/close"))).toBe(false);
    await u.clear(screen.getByLabelText(new RegExp(t.l15CloseEvidence.slice(0, 8))));
    await u.type(screen.getByLabelText(new RegExp(t.l15CloseEvidence.slice(0, 8))), "মেরামত শেষ, ছবি আছে");
    await u.click(screen.getByRole("button", { name: t.l15CloseButton }));
    expect(calls.some((c) => c.key.endsWith("/close"))).toBe(false);
    const dlg = screen.getByRole("dialog", { hidden: true });
    await u.click(within(dlg).getByRole("button", { name: t.l15CloseButton, hidden: true }));
    await waitFor(() => expect(calls.find((c) => c.key.endsWith("/close"))?.body).toEqual({ evidence: "মেরামত শেষ, ছবি আছে" }));
  });

  it("a closed task offers no action; empty and no-access states", async () => {
    stub({ "GET /liaison/cases": () => json(200, { data: [{ ...kase, task_status: "closed", closure_evidence: "প্রমাণ আছে" }] }) });
    const u = userEvent.setup();
    const a = render(<LiaisonPanel />);
    await u.click(await screen.findByRole("button", { name: new RegExp(t.lsOpenDetail) }));
    expect(screen.queryByRole("button", { name: t.l15CloseButton })).not.toBeInTheDocument();
    expect(screen.getByText(t.l15Closed)).toBeInTheDocument();
    a.unmount();
    stub({ "GET /liaison/cases": () => json(200, { data: [] }) });
    const b = render(<LiaisonPanel />);
    expect(await screen.findByText(t.l15NoCases)).toBeInTheDocument();
    b.unmount();
    stub({ "GET /liaison/cases": () => json(403, { code: "forbidden" }) });
    render(<LiaisonPanel />);
    expect(await screen.findByText(t.owNoAccessTitle)).toBeInTheDocument();
  });
});
