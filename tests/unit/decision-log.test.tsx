import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import DecisionLog from "@/components/ideas/DecisionLog";
import QueryProvider from "@/components/QueryProvider";
import { listDecisionLog } from "@/lib/decision-log";
import { entryKey } from "@/lib/decision-log-api";
import { dict } from "@/lib/i18n";
import { json, stub } from "./helpers-r11";

afterEach(() => { vi.unstubAllGlobals(); });

/** A fake query builder: every method returns itself, awaiting it gives the rows of that view. */
function fakeSb(rows: Record<string, unknown[]>) {
  const used: string[] = [];
  const sb = { from(view: string) { used.push(view); const b: Record<string, unknown> = {}; for (const m of ["select", "eq", "in", "not", "order", "limit"]) b[m] = () => b; b.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows[view] ?? [], error: null }).then(ok); return b; } };
  return { sb, used };
}
const ctx = (sb: unknown, qs: string) => ({ sb, url: new URL(`http://x/api/v1/decisions?${qs}`), params: {} }) as never;

describe("area decision log service (WP 3)", () => {
  const rows = {
    public_ideas: [{ ref: "ID-1", title: "রাস্তা", status: "declined", decision_note: "বাজেট নেই", decided_at: "2026-12-02T00:00:00Z", is_demo: false }],
    public_commitments: [{ ref: "CM-1", title: "ড্রেন", is_demo: true }],
    public_commitment_events: [{ commitment_ref: "CM-1", from_status: "in_progress", to_status: "delayed", note: "ঠিকাদার নেই", created_at: "2026-12-04T00:00:00Z" }],
    public_pb_cycles: [{ ref: "PB-1", title: "বাজেট", followed_result: false, deviation_reason: "জরুরি কাজ", outcome_recorded_at: "2026-12-03T00:00:00Z", is_demo: false }],
    public_announcements: [{ ref: "AN-1", title: "ঘোষণা", published_at: "2026-12-01T00:00:00Z", is_demo: false }],
  };
  it("merges the four public views newest first, with the office's own reasons and sample labels", async () => {
    const { sb, used } = fakeSb(rows);
    const r = await listDecisionLog(ctx(sb, "constituency=dhaka-1"));
    const d = r.data as { kind: string; reason: string | null; is_sample?: boolean; href: string | null }[];
    expect(d.map((x) => x.kind)).toEqual(["commitment", "budget", "idea", "announcement"]);
    expect(d.map((x) => x.reason)).toEqual(["ঠিকাদার নেই", "জরুরি কাজ", "বাজেট নেই", null]);
    expect(d[0].is_sample).toBe(true);
    expect(d[3].href).toBeNull();
    expect(used.every((v) => v.startsWith("public_"))).toBe(true);
  });
  it("reads only the kind that was asked for and needs an area", async () => {
    const { sb, used } = fakeSb(rows);
    await listDecisionLog(ctx(sb, "constituency=dhaka-1&kind=idea"));
    expect(used).toEqual(["public_ideas"]);
    await expect(listDecisionLog(ctx(sb, ""))).rejects.toBeTruthy();
  });
  it("every sentence the page can show exists in Bangla and English", () => {
    const outs: [string, string | null][] = [["idea", "under_consideration"], ["idea", "planned"], ["idea", "declined"], ["commitment", "in_progress"], ["commitment", "delivered"], ["commitment", "delayed"], ["commitment", "dropped"], ["budget", "followed"], ["budget", "not_followed"], ["budget", null], ["announcement", null]];
    for (const [kind, outcome] of outs) for (const l of ["bn", "en"] as const) expect((dict[l] as unknown as Record<string, string>)[entryKey({ kind: kind as never, outcome })]).toBeTruthy();
  });
});

describe("area decision log view (WP 3)", () => {
  const e = (over: object = {}) => ({ kind: "idea", ref: "ID-1", title: "রাস্তা মেরামত", at: "2026-12-02T00:00:00Z", outcome: "declined", reason: null, href: "/ideas/ID-1", ...over });
  it("shows a reason, says plainly when there is none, and filters by kind", async () => {
    const calls = stub({ "GET /decisions": (_b, url) => json(200, { data: /kind=budget/.test(url ?? "") ? [e({ kind: "budget", ref: "PB-1", title: "বাজেট", outcome: "not_followed", reason: "জরুরি কাজ", href: "/budgeting/PB-1" })] : [e()] }) });
    render(<QueryProvider><DecisionLog constituency="dhaka-1" /></QueryProvider>);
    expect(await screen.findByText("রাস্তা মেরামত")).toBeTruthy();
    expect(screen.getByText(/অফিস কোনো কারণ লেখেনি/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "বাজেটের ভোট" }));
    expect(await screen.findByText("জরুরি কাজ")).toBeTruthy();
    expect(calls.some((c) => /kind=budget/.test(c.url))).toBe(true);
  });
  it("shows an empty state, not an invented list", async () => {
    stub({ "GET /decisions": () => json(200, { data: [] }) });
    render(<QueryProvider><DecisionLog constituency="dhaka-1" /></QueryProvider>);
    expect(await screen.findByText("এখনো কোনো সিদ্ধান্ত প্রকাশ হয়নি")).toBeTruthy();
  });
});
