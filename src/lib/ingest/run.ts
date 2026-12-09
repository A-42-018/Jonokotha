import type { SupabaseClient } from "@supabase/supabase-js";
import { country } from "../country";
import { closingInstant } from "../notice-rules";
import { politeFetch, politeFetchBinary, type FetchDeps } from "./fetcher";
import { attachmentMime, extractMemoNo, officialLink, visibleText, type NoticeCandidate } from "./notice-candidates";
import { helplineEvidence, parseByKind } from "./parse";
import { parseNotices } from "./parsers";

export interface DueSource {
  id: string; key: string; url: string; kind: string; license: string; min_interval_ms: number; max_bytes: number; is_demo: boolean;
  /** Collector sources (kinds gov_*, migration 0305). */
  parser?: string | null; issuer_body_id?: string | null; default_kind?: string | null; priority?: number | null; max_new_per_run?: number | null; fetch_detail?: boolean | null;
}
export interface RunSummary { key: string; status: string; staged?: number; rejected?: number; merged?: number; deferred?: number; error?: string }

/** Source kinds whose items become collected notices (reviewed by a person). `gov_projects` is staged like other public data (NT-W2 reviews it). */
export const NOTICE_SOURCE_KINDS = ["gov_notices", "gov_tenders", "gov_jobs", "gov_gazette"] as const;
export const COLLECTOR_KINDS = [...NOTICE_SOURCE_KINDS, "gov_projects"] as const;
const isNoticeKind = (k: string) => (NOTICE_SOURCE_KINDS as readonly string[]).includes(k);

/** About how long one scheduled call may keep starting new work; the rest stays due and goes first next time. */
export const RUN_BUDGET_MS = 40_000;
const MAX_ATTACHMENT_BYTES = 5_000_000;
export interface RunOptions { deadline?: number }

const sameHost = (url: string, base: string) => { try { return new URL(url).host === new URL(base).host; } catch { return false; } };

/**
 * Optional second look at the notice's own page (source option `fetch_detail`): its PDF links, its memo number, and the checksum of the first PDF so the same
 * file on another site is recognised. Only pages and files on the source's own host, under the same politeness rules, and only until the time is up.
 */
async function addDetail(c: NoticeCandidate, s: DueSource, deps: FetchDeps, deadline: number): Promise<NoticeCandidate> {
  const now = deps.now ?? Date.now;
  const polite = { minIntervalMs: s.min_interval_ms, maxBytes: s.max_bytes };
  let out = c;
  if (!attachmentMime(c.url) && sameHost(c.url, s.url) && now() < deadline) {
    const page = await politeFetch(c.url, polite, deps);
    if (page.outcome === "ok") {
      const files = new Map(c.attachments.map((a) => [a.url, a]));
      for (const m of page.body!.matchAll(/<a\b[^>]*?href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
        const url = officialLink(m[1] ?? m[2] ?? "", c.url);
        if (url && attachmentMime(url) === "application/pdf" && !files.has(url)) files.set(url, { url, mime: "application/pdf" });
      }
      out = { ...c, memo_no: c.memo_no ?? extractMemoNo(visibleText(page.body!)), attachments: [...files.values()].slice(0, 5) };
    }
  }
  const first = out.attachments.find((a) => a.mime === "application/pdf" && sameHost(a.url, s.url));
  if (first && now() < deadline) {
    const file = await politeFetchBinary(first.url, { ...polite, maxBytes: MAX_ATTACHMENT_BYTES }, deps);
    if (file.outcome === "ok") out = { ...out, attachments: out.attachments.map((a) => (a === first ? { ...a, sha256: file.checksum, bytes: file.bytes } : a)) };
  }
  return out;
}

interface StageCounts { created: number; merged: number; deferred: number; rejected: number }

/** Sends the candidates the database does not already know to `notice_stage_collected`. Returns the counts, or the reason it refused. */
async function stageNotices(sb: SupabaseClient, run: string, s: DueSource, body: string, deps: FetchDeps, deadline: number): Promise<{ counts: StageCounts } | { error: string }> {
  let found: NoticeCandidate[];
  try { found = parseNotices(s.parser ?? "", body, { baseUrl: s.url, timeZone: country().timezone }); } catch (e) { return { error: `parse: ${(e as Error).message}` }; }
  const zero: StageCounts = { created: 0, merged: 0, deferred: 0, rejected: 0 };
  if (!found.length) return { counts: zero };
  const known = await sb.rpc("notice_known_urls", { p_urls: found.map((c) => c.url) });
  if (known.error) return { error: "stage: could not check known links" };
  const seen = new Set((known.data as string[] | null) ?? []);
  let fresh = found.filter((c) => !seen.has(c.url));
  if (!fresh.length) return { counts: zero };
  if (s.fetch_detail) {
    const cap = s.max_new_per_run ?? 20;
    const detailed: NoticeCandidate[] = [];
    // sequential on purpose (politeness)
    for (const [i, c] of fresh.entries()) detailed.push(i < cap ? await addDetail(c, s, deps, deadline) : c);
    fresh = detailed;
  }
  // a closing day means the end of that day in the country's time zone
  const items = fresh.map((c) => ({ ...c, closes_at: c.closes_at ? closingInstant(c.closes_at, country().timezone) : null }));
  const staged = await sb.rpc("notice_stage_collected", { p_run: run, p_items: items });
  if (staged.error) return { error: (staged.error as { details?: string }).details === "collector_off" ? "collector_off" : "stage: refused by the database" };
  const d = (staged.data ?? {}) as { created?: number; merged?: number; deferred?: number; rejected_personal_data?: number };
  return { counts: { created: d.created ?? 0, merged: d.merged ?? 0, deferred: d.deferred ?? 0, rejected: d.rejected_personal_data ?? 0 } };
}

/**
 * Runs one source: fetch politely, record the run (lineage: source, licence, fetch date, checksum) and stage records for review.
 * `sb` must be the service-role client; every database step is a function that refuses anyone else.
 * `helplineNumbers`: for kind "helpline", the numbers whose presence on the page is recorded as evidence.
 */
export async function runSource(sb: SupabaseClient, s: DueSource, deps: FetchDeps = {}, helplineNumbers: string[] = [], opts: RunOptions = {}): Promise<RunSummary> {
  const { data: run, error } = await sb.rpc("ingest_begin_run", { p_source: s.id });
  if (error || !run) return { key: s.key, status: "error", error: "could not open run" };
  const finish = async (status: string, extra: Record<string, unknown> = {}) =>
    sb.rpc("ingest_finish_run", { p_run: run, p_status: status, p_http: null, p_bytes: null, p_checksum: null, p_robots: null, p_error: null, ...extra });
  const { data: src } = await sb.from("ingestion_sources").select("enabled, license_ok").eq("id", s.id).single();
  if (!src?.enabled || !src?.license_ok) return { key: s.key, status: "blocked_licence" };   // begin_run already closed it

  const r = await politeFetch(s.url, { minIntervalMs: s.min_interval_ms, maxBytes: s.max_bytes }, deps);
  const common = { p_http: r.httpStatus ?? null, p_bytes: r.bytes ?? null, p_robots: r.robotsAllowed, p_error: r.error ?? null };
  if (r.outcome !== "ok") { await finish(r.outcome, common); return { key: s.key, status: r.outcome, error: r.error }; }

  // Collected notices are staged BEFORE the run is closed, and also when the page is unchanged: the cap on new items per run leaves some for later runs, and
  // the database skips what it already has. A refused staging closes the run as an error, so the checksum is not recorded as handled.
  if (isNoticeKind(s.kind)) {
    const out = await stageNotices(sb, run as string, s, r.body!, deps, opts.deadline ?? (deps.now ?? Date.now)() + RUN_BUDGET_MS);
    if ("error" in out) {
      await finish("error", { ...common, p_checksum: r.checksum, p_error: out.error.slice(0, 280) });
      return { key: s.key, status: "error", error: out.error.startsWith("parse") ? "parse failed" : out.error };
    }
    const { data: fin } = await finish("ok", { ...common, p_checksum: r.checksum });
    const c = out.counts;
    return { key: s.key, status: (fin as { status?: string } | null)?.status ?? "ok", staged: c.created, merged: c.merged, deferred: c.deferred, rejected: c.rejected };
  }

  let records: { key: string; payload: Record<string, unknown> }[] = [];
  try {
    if (s.kind === "helpline") records = helplineNumbers.map((n) => ({ key: `helpline-${n}`, payload: { number: n, ...helplineEvidence(r.body!, n), checksum: r.checksum, source_url: s.url } }));
    else if (s.kind === "gov_projects") records = parseNotices(s.parser ?? "", r.body!, { baseUrl: s.url, timeZone: country().timezone }).map((c) => ({ key: c.url.slice(0, 200), payload: { ...c } }));
    else records = parseByKind(s.kind, r.body!, s.url, r.contentType);
  } catch (e) { await finish("error", { ...common, p_checksum: r.checksum, p_error: `parse: ${(e as Error).message}`.slice(0, 280) }); return { key: s.key, status: "error", error: "parse failed" }; }

  const { data: fin } = await sb.rpc("ingest_finish_run", { p_run: run, p_status: "ok", p_checksum: r.checksum, ...common });
  const status = (fin as { status?: string } | null)?.status ?? "ok";
  let staged = 0, rejected = 0;
  if (records.length && status === "ok") {
    const { data: st } = await sb.rpc("ingest_stage_records", { p_run: run, p_records: records });
    staged = (st as { staged?: number } | null)?.staged ?? 0; rejected = (st as { rejected_personal_data?: number } | null)?.rejected_personal_data ?? 0;
  }
  return { key: s.key, status, staged, rejected };
}

/**
 * The scheduled job: every enabled, licence-checked source whose refresh is due, in the database's order (priority, then longest unfetched). Sequential on
 * purpose (politeness). After about RUN_BUDGET_MS no new source is started; those left are reported as `skipped_budget` and stay due.
 */
export async function runDueSources(sb: SupabaseClient, deps: FetchDeps = {}, budgetMs = RUN_BUDGET_MS): Promise<RunSummary[]> {
  const now = deps.now ?? Date.now;
  const deadline = now() + budgetMs;
  const { data, error } = await sb.rpc("ingest_due_sources");
  if (error) return [{ key: "*", status: "error", error: "could not list sources" }];
  const out: RunSummary[] = [];
  for (const s of (data ?? []) as DueSource[]) {
    if (now() >= deadline) { out.push({ key: s.key, status: "skipped_budget" }); continue; }
    out.push(await runSource(sb, s, deps, s.kind === "helpline" ? await trackedHelplineNumbers(sb) : [], { deadline }));
  }
  return out;
}

async function trackedHelplineNumbers(sb: SupabaseClient): Promise<string[]> {
  const { data } = await sb.from("helplines").select("number").neq("verification_status", "rejected");
  return [...new Set((data ?? []).map((h) => h.number as string))];
}
