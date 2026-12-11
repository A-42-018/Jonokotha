import type { SupabaseClient } from "@supabase/supabase-js";
import { draftNotice, MAX_PDF_BYTES, pageText, type DraftFlag, type DraftResult } from "./ai/notice-draft";
import { localProvider } from "./ai/ollama";
import { country } from "./country";
import { politeFetch, politeFetchBinary, type FetchDeps } from "./ingest/fetcher";
import { attachmentMime } from "./ingest/notice-candidates";

/**
 * Reads the official page of a collected notice, asks for a draft and stores it (NT-C2). The collector keeps no page text, so the page is read again here,
 * under the same rules as every fetch (robots.txt, gap between requests, size cap, no redirects). Nothing read here is stored; only the draft is.
 * Needs the service role: notice_set_ai_draft (0304) is not callable by a person.
 */
const POLITE = { minIntervalMs: 2000, timeoutMs: 8000 };
const MAX_PAGE_BYTES = 2_000_000;

export interface DraftTarget {
  id: string; ref: string; status: string; kind: string; title_bn: string | null; title_en?: unknown; issued_on?: unknown; closes_at?: unknown; source_url: string | null;
}

const sameHost = (a: string, b: string) => { try { return new URL(a).host === new URL(b).host; } catch { return false; } };

/** The page text, and a PDF only when the notice is a PDF or the page says next to nothing. */
export async function readSource(url: string, files: string[], deps: FetchDeps = {}): Promise<{ text: string; pdf: Uint8Array | null; pdfFailed: boolean }> {
  let text = "";
  if (attachmentMime(url) === null) {
    const page = await politeFetch(url, { ...POLITE, maxBytes: MAX_PAGE_BYTES }, deps);
    if (page.outcome === "ok") text = pageText(page.body!);
  }
  const isPdf = (u: string) => attachmentMime(u) === "application/pdf";
  const wanted = isPdf(url) ? url : text.length < 400 ? files.find((f) => isPdf(f) && sameHost(f, url)) : undefined;
  if (!wanted) return { text, pdf: null, pdfFailed: false };
  const got = await politeFetchBinary(wanted, { ...POLITE, maxBytes: MAX_PDF_BYTES }, deps);
  return got.outcome === "ok" ? { text, pdf: got.data!, pdfFailed: false } : { text, pdf: null, pdfFailed: true };
}

const text = (v: unknown) => (typeof v === "string" && v ? v : null);
export const today = (timeZone: string, now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export type SavedDraft =
  | { ok: true; ref: string; fields: Record<string, unknown>; flags: DraftFlag[]; used_model: boolean; original_text: string; quotes: string[]; action_needed: string }
  | { ok: false; reason: Extract<DraftResult, { ok: false }>["reason"] | "not_logged" | "not_saved" };

export async function draftAndSave(service: SupabaseClient, n: DraftTarget, who: { actorId?: string | null; requestId?: string | null } = {}, deps: FetchDeps = {}): Promise<SavedDraft> {
  const timeZone = country().timezone;
  const { data: files } = await service.from("notice_files").select("url").eq("notice_id", n.id).not("url", "is", null);
  const source = n.source_url ? await readSource(n.source_url, ((files ?? []) as { url: string }[]).map((f) => f.url), deps) : { text: "", pdf: null, pdfFailed: false };
  const r = await draftNotice({
    collected: { title_bn: n.title_bn, title_en: text(n.title_en), kind: n.kind, issued_on: text(n.issued_on), closes_at: text(n.closes_at) },
    text: source.text, pdf: source.pdf, timeZone, today: today(timeZone), ...who,
  });
  if (!r.ok) return r;
  // approval marks the summary "AI draft, reviewed" only when the run is recorded on the notice: without it, nothing from a model is stored
  if (r.usedModel && !r.runId) return { ok: false, reason: "not_logged" };
  const flags: DraftFlag[] = source.pdfFailed ? [...r.flags, { code: "pdf_not_read" }] : r.flags;
  const { error } = await service.rpc("notice_set_ai_draft", { p_ref: n.ref, p_run: r.runId, p_fields: r.fields, p_flags: flags });
  if (error) return { ok: false, reason: "not_saved" };
  return { ok: true, ref: n.ref, fields: { ...r.fields }, flags, used_model: r.usedModel, original_text: r.source, quotes: r.quotes, action_needed: r.actionNeeded };
}

/** The automatic job: only with a model provider, only inside the daily cap the database counts, one item per call by default. */
export async function runAutoDrafts(service: SupabaseClient, limit = 1, deps: FetchDeps = {}): Promise<{ note?: string; drafted: string[]; failed: { ref: string; reason: string }[] }> {
  const none = { drafted: [], failed: [] };
  if (!process.env.ANTHROPIC_API_KEY && !localProvider()) return { note: "no model provider configured", ...none };
  const claim = await service.rpc("notice_ai_claim", { p_limit: limit });
  if (claim.error) return { note: "claim failed", ...none };
  const refs = ((claim.data ?? []) as (string | { notice_ai_claim: string })[]).map((x) => (typeof x === "string" ? x : x.notice_ai_claim));
  const drafted: string[] = [], failed: { ref: string; reason: string }[] = [];
  for (const ref of refs) {
    const { data } = await service.from("notices").select("id,ref,status,kind,title_bn,title_en,issued_on,closes_at,source_url").eq("ref", ref).maybeSingle();
    const n = data as DraftTarget | null;
    if (!n || n.status !== "collected") continue;
    const out = await draftAndSave(service, n, {}, deps);
    if (out.ok) drafted.push(ref); else failed.push({ ref, reason: out.reason });
  }
  return { drafted, failed };
}
