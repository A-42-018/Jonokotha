import { api, ApiError } from "@/lib/api-client";

export type Lang = "bn" | "en";

/** Which language a public text is written in: any Bangla letter means Bangla, else English. Used to pick the other one. */
export const detectLang = (text: string): Lang => (/[ঀ-৿]/.test(text) ? "bn" : "en");
export const otherLang = (l: Lang): Lang => (l === "bn" ? "en" : "bn");

export interface Translation { available: boolean; translation?: string; target: Lang; machine_translated: true }
/** `POST /ai/translate` (documented, live). The server cuts at 2000 characters, so longer text is cut here first. */
export const translate = (text: string, to: Lang) =>
  api<Translation>("/ai/translate", { body: { text: text.trim().slice(0, 2000), to } }).then((r) => r.data);

// ---- Idea Assistant: clarity suggestions (B5.10; WP 17c). Live route: POST /ai/idea-assist ----
/**
 * `POST /ai/idea-assist {title, body}` returns `{clearer_title, questions[], encouragement, source: "ai" | "rules"}`. Suggestions only; nothing is
 * applied or stored. `source: "rules"` means the model was not used and simple code asked the questions. The answer is mapped to a list the panel shows.
 */
export interface Clarity { available: boolean; suggestions: { text: string; kind: "title" | "question" }[]; source: "ai" | "rules"; encouragement: string }
interface IdeaAssistData { clearer_title?: string; questions?: string[]; encouragement?: string; source?: string }
export const fetchClarity = (title: string, body: string): Promise<Clarity> =>
  api<IdeaAssistData>("/ai/idea-assist", { body: { title: title.trim().slice(0, 120), body: body.trim().slice(0, 2000) } }).then((r) => {
    const d = r.data ?? {};
    const suggestions: Clarity["suggestions"] = [];
    if (typeof d.clearer_title === "string" && d.clearer_title.trim()) suggestions.push({ text: d.clearer_title.trim(), kind: "title" });
    for (const q of d.questions ?? []) if (typeof q === "string" && q.trim()) suggestions.push({ text: q.trim(), kind: "question" });
    return { available: true, suggestions, source: d.source === "ai" ? "ai" : "rules", encouragement: typeof d.encouragement === "string" ? d.encouragement.trim() : "" };
  });

/** The route is missing or switched off (404, 405, 501, 503): show "not switched on" instead of an error. */
export const isNotOn = (e: unknown) => e instanceof ApiError && [404, 405, 501, 503].includes(e.status);

// ---- Weekly insight briefs for offices (B7.9, WP 17c). Live routes: GET /office/briefs and POST /office/briefs/{id}/review ----
export type InsightStatus = "draft" | "reviewed" | "shared" | "withdrawn";
/** What the panel shows. `case_refs` is always empty: the weekly brief is built from counts, never from single cases. */
export interface InsightBrief { id: string; period_days: number; status: InsightStatus; narrative: string; case_refs: string[]; created_at: string; /** true when no model draft exists and the text is a plain counts line. */ counts_only?: boolean }
interface BriefRow { id: string; status: string; payload?: Record<string, unknown> | null; narrative_draft?: string | null; narrative?: string | null; generated_at: string }
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
/**
 * A plain Bangla line made only from the counts in the payload, used when no model draft exists (no key, or the model's text failed the number
 * check). Every number in it is read from the payload; a count the database hid (fewer than five people) is left out, never guessed.
 */
export function countsLine(payload: Record<string, unknown> | null | undefined): string {
  const p = payload ?? {};
  const parts: string[] = [];
  const rec = num(p.received), res = num(p.resolved), wait = num(p.ideas_awaiting_response), late = num(p.ideas_overdue), delayed = num(p.commitments_delayed);
  if (rec !== null) parts.push(`গত ৭ দিনে ${rec}টি সমস্যা এসেছে`);
  if (res !== null) parts.push(`${res}টির সমাধান হয়েছে`);
  if (wait) parts.push(`${wait}টি আইডিয়ার উত্তর বাকি (দেরি: ${late ?? 0}টি)`);
  if (delayed) parts.push(`${delayed}টি প্রতিশ্রুতি পিছিয়ে আছে`);
  const head = parts.length ? "এআই-এর লেখা খসড়া নেই, শুধু গোনা সংখ্যা: " + parts.join(", ") + "।" : "";
  return `${head}${p.received_suppressed === true ? " কম সংখ্যার তথ্য গোপন রাখা হয়েছে।" : ""}`.trim();
}
const mapStatus = (s: string): InsightStatus => (s === "approved" ? "shared" : s === "withdrawn" ? "withdrawn" : "draft");
/** Counts lines shown to the person, by brief id, so approving sends exactly the text that was on screen. */
const shownCounts = new Map<string, string>();
export const toInsight = (r: BriefRow): InsightBrief => {
  const text = (r.status === "approved" ? r.narrative : r.narrative_draft) ?? "";
  const line = text.trim() ? "" : countsLine(r.payload);
  if (line) shownCounts.set(r.id, line); else shownCounts.delete(r.id);
  return { id: r.id, period_days: num(r.payload?.period_days) ?? 7, status: mapStatus(r.status), narrative: text.trim() || line, case_refs: [], created_at: r.generated_at, counts_only: !text.trim() };
};
export const fetchInsights = () => api<BriefRow[]>("/office/briefs").then((r) => (r.data ?? []).map(toInsight));
/**
 * A person reads the brief, then shares it (the database call "approve") or withdraws it. When there was no model draft, the counts line the
 * person just read is sent as the text to approve, so the person approves exactly what was on screen.
 */
export const reviewInsight = (id: string, action: "share" | "withdraw", shownText: string | undefined = shownCounts.get(id)) =>
  api<unknown>(`/office/briefs/${encodeURIComponent(id)}/review`, { body: action === "share" ? { decision: "approve", ...(shownText && shownText.trim().length >= 10 ? { narrative: shownText.trim() } : {}) } : { decision: "withdraw" } });
/** Only a draft can be shared; a shared or reviewed one can be withdrawn; a withdrawn one has no action. */
export const nextActions = (s: InsightStatus): ("share" | "withdraw")[] => (s === "draft" ? ["share", "withdraw"] : s === "shared" || s === "reviewed" ? ["withdraw"] : []);
