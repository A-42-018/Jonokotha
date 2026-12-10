// NT-C1: the preview and the registration rules (fake database, fake fetch), and the two admin screens (fake API). All data is invented.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ReviewQueue from "../../src/components/notices-admin/CollectedQueue";
import SourceAdmin from "../../src/components/notices-admin/SourceForm";
import I18nProvider from "../../src/components/ui/I18nProvider";
import { ToastProvider } from "../../src/components/ui/Toast";
import type { Ctx } from "../../src/lib/api";
import { dict } from "../../src/lib/i18n";
import { resetFetcherState, type FetchLike } from "../../src/lib/ingest/fetcher";
import { listSources, previewIngestionSource } from "../../src/lib/notice-sources";
import { registerIngestionSource } from "../../src/lib/pilot-service";

type Row = Record<string, unknown>;
function ctx(o: { role?: string; source?: Row | null; body?: unknown } = {}) {
  const writes: { fn: string; args: unknown }[] = [];
  const sb = {
    rpc: async (fn: string, args?: unknown) => {
      if (fn === "notice_source_suffixes") return { data: [".example.test"], error: null };
      writes.push({ fn, args });
      return { data: "id-1", error: null };
    },
    from: (table: string) => {
      const rows = table === "gov_bodies" ? [{ id: "b1", slug: "sample-ministry" }] : o.source ? [o.source] : [];
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "order", "limit", "in"]) q[m] = () => q;
      q.maybeSingle = async () => ({ data: rows[0] ?? null, error: null });
      q.then = (ok: (v: unknown) => unknown) => ok({ data: rows, error: null });
      return q;
    },
  };
  const c = { sb, actor: { id: "u", role: o.role ?? "admin", offices: [], aal: "aal2" }, params: { key: "sample" }, body: o.body ?? {}, url: new URL("http://localhost/x") } as unknown as Ctx;
  return { c, writes };
}
const SOURCE = { key: "sample", url: "https://sample.example.test/feed", parser: "rss", min_interval_ms: 1000, max_bytes: 100_000, issuer_body_id: "b1", id: "secret-id", knowledge_source_id: "k" };
const res = (status: number, body = "") => ({ status, headers: { get: () => null }, text: async () => body });
const FEED = "<rss><channel><item><title>Sample notice one</title><link>https://sample.example.test/1</link></item></channel></rss>";

describe("preview and sources", () => {
  beforeEach(() => resetFetcherState());
  const fetch: FetchLike = async (url) => (url.endsWith("/robots.txt") ? res(404) : res(200, FEED));

  it("preview parses and writes nothing", async () => {
    const { c, writes } = ctx({ source: SOURCE });
    const out = await previewIngestionSource(c, { fetch, sleep: async () => {} });
    expect(out.data).toMatchObject({ outcome: "ok", total: 1, items: [{ title: "Sample notice one" }] });
    expect(writes).toEqual([]);
  });
  it("preview is for administrators only and only for an official address with a parser", async () => {
    await expect(previewIngestionSource(ctx({ role: "moderator", source: SOURCE }).c)).rejects.toMatchObject({ code: "forbidden" });
    await expect(previewIngestionSource(ctx({ source: { ...SOURCE, url: "https://evil.invalid/x" } }).c)).rejects.toMatchObject({ code: "rule_not_met" });
    await expect(previewIngestionSource(ctx({ source: { ...SOURCE, parser: null } }).c)).rejects.toMatchObject({ code: "rule_not_met" });
    await expect(previewIngestionSource(ctx({ source: null }).c)).rejects.toMatchObject({ code: "not_found" });
  });
  it("the list names the issuer by slug and passes no internal id", async () => {
    const out = await listSources(ctx({ source: SOURCE }).c);
    const row = (out.data as Row[])[0];
    expect(row).toMatchObject({ key: "sample", issuer: "sample-ministry", parser: "rss" });
    expect(row).not.toHaveProperty("id");
    expect(row).not.toHaveProperty("knowledge_source_id");
  });
  it("registering: a collector source needs a parser and an issuer; an ordinary source takes none of the new fields and calls the old function", async () => {
    const base = { key: "sample", name: "Sample source", url: "https://sample.example.test/n", license: "invented" };
    await expect(registerIngestionSource(ctx({ body: { ...base, kind: "gov_notices" } }).c)).rejects.toMatchObject({ fieldErrors: { parser: "required_or_invalid", issuer: "required_or_invalid" } });
    await expect(registerIngestionSource(ctx({ body: { ...base, kind: "other", parser: "rss" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    const a = ctx({ body: { ...base, kind: "gov_notices", parser: "rss", issuer: "sample-ministry" } });
    await registerIngestionSource(a.c);
    expect(a.writes[0].args).toMatchObject({ p_parser: "rss", p_issuer: "sample-ministry", p_refresh_hours: 24, p_max_new: 20 });
    const b = ctx({ body: { ...base, kind: "other" } });
    await registerIngestionSource(b.c);
    expect(b.writes[0].args).not.toHaveProperty("p_parser");
  });
});

// ---- screens -------------------------------------------------------------------------------------------------------------------------------------------------

const t = dict.bn;
const calls: { url: string; method: string; body: unknown }[] = [];
let answers: Record<string, unknown> = {};
const reply = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200, headers: { "content-type": "application/json" } });
const mount = (ui: React.ReactNode) => render(<I18nProvider lang="bn" dicts={{ bn: t }}><ToastProvider>{ui}</ToastProvider></I18nProvider>);

const BODY = { id: "b1", slug: "sample-ministry", name_bn: "নমুনা মন্ত্রণালয়", name_en: "Sample Ministry" };
const NOTICE = {
  ref: "NT-2026-1", kind: "notice", origin: "collector", status: "collected", title_bn: "নমুনা শিরোনাম", title_en: null, summary_bn: null, summary_en: null, memo_no: null,
  issued_on: "2026-03-01", closes_at: null, source_url: "https://sample.example.test/1", issuer_body_id: "b1", scope_level: "national", created_at: "2026-03-02T00:00:00Z",
};

describe("screens", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : undefined });
      const path = url.replace("/api/v1", "").split("?")[0];
      return reply(answers[path] ?? []);
    }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); answers = {}; });

  it("the queue says when there is nothing to review", async () => {
    mount(<ReviewQueue />);
    expect(await screen.findByText(t.ncaEmpty)).toBeTruthy();
  });
  it("approving needs a summary, sends only what changed, and shows duplicates", async () => {
    answers = {
      "/admin/notices": [NOTICE], "/admin/gov/bodies": [BODY],
      "/admin/notices/NT-2026-1": { notice: NOTICE, files: [], possible_duplicates: [{ ref: "NT-2026-0", status: "published", reason: "same_title" }] },
      "/admin/notices/NT-2026-1/review": { ref: "NT-2026-1", status: "published" },
    };
    mount(<ReviewQueue />);
    fireEvent.click(await screen.findByRole("button", { name: t.ncaReview }));
    expect(await screen.findByText(t.ncaDupTitle)).toBeTruthy();
    const approve = screen.getByRole("button", { name: t.ncaApprove }) as HTMLButtonElement;
    expect(approve.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(t.ncaSummaryBn), { target: { value: "এটি কেবল পরীক্ষার জন্য লেখা।" } });
    expect(approve.disabled).toBe(false);
    fireEvent.click(approve);
    const confirm = screen.getAllByRole("button", { name: t.ncaApprove }).at(-1)!;
    fireEvent.click(confirm);
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ decision: "approve", changes: { summary_bn: "এটি কেবল পরীক্ষার জন্য লেখা।" } });
  });
  it("shows an AI draft beside the original with its warnings, and asks for a new one only when pressed", async () => {
    const drafted = { ...NOTICE, summary_bn: "খসড়া সারাংশ", ai_flags: [{ code: "number_unsupported", field: "summary_bn", value: "৪০" }] };
    answers = {
      "/admin/notices": [drafted], "/admin/gov/bodies": [BODY],
      "/admin/notices/NT-2026-1": { notice: drafted, files: [], possible_duplicates: [] },
      "/admin/notices/NT-2026-1/ai-draft": { ref: "NT-2026-1", used_model: true, original_text: "মূল পাতার নমুনা লেখা", quotes: [], action_needed: "" },
    };
    mount(<ReviewQueue />);
    fireEvent.click(await screen.findByRole("button", { name: t.ncaReview }));
    expect(await screen.findByText(t.ncaDraftChip)).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("৪০");
    expect(screen.getByText(t.ncaOriginalNone)).toBeTruthy();
    expect(calls.some((c) => c.method === "POST")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: t.ncaDraftMake }));
    expect(await screen.findByText("মূল পাতার নমুনা লেখা")).toBeTruthy();
    expect(calls.filter((c) => c.method === "POST").map((c) => c.url)).toEqual(["/api/v1/admin/notices/NT-2026-1/ai-draft"]);
  });
  it("the sources screen lists only collector sources and offers the licence check before switching on", async () => {
    answers = { "/admin/ingestion/sources": [
      { key: "sample", name: "Sample source", kind: "gov_notices", url: "https://sample.example.test/n", license: "invented", license_ok: false, enabled: false },
      { key: "geo", name: "Boundaries source", kind: "boundaries", url: "https://example.test/g", license: "invented", license_ok: true, enabled: true },
    ] };
    mount(<SourceAdmin />);
    expect(await screen.findByText("Sample source")).toBeTruthy();
    expect(screen.queryByText("Boundaries source")).toBeNull();
    expect(screen.getByRole("button", { name: t.ncaLicenceBtn })).toBeTruthy();
    expect(screen.queryByRole("button", { name: t.ncaFetch })).toBeNull();
  });
});
