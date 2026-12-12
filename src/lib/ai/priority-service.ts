import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { AiChoice, AiPriority, AiSort, AiSortResult } from "../ai-sort";
import { ApiError, fromDbError, parse, type Ctx } from "../api";
import { can } from "../auth";
import { detectEmergency } from "../emergency";
import { sharedRateLimit } from "../rate-limit-shared";
import { aiAvailable, localName, localProvider } from "./ollama";
import { PRIORITY_SORT_V1 } from "./prompts";
import { AI_SORT_CAP, contentHash, maxTokensFor, sortWithModel, SortOut, type SortCase } from "./priority";
import { defaultModel, runAgent } from "./run";
import { LEVELS } from "./triage";

const KEY = z.string().max(60).regex(/^[a-z0-9-]+$/, "invalid");
const REF = /^[A-Za-z0-9-]{3,40}$/;
const CLOSED = "(resolved,closed,rejected,duplicate,out_of_jurisdiction)";
const ISSUE_COLS = "id,ref,title,description,area,category,duration_text,affected_who,created_at";
const STORED_COLS = "issue_id,content_hash,level,reason,facts,emergency,decision,final_level,sorted_at,decided_at";
/** Open cases looked at, newest first (the database's usual row limit). */
const OPEN_MAX = 1000;
/** Ids per request, so a long list does not make an over-long address. */
const CHUNK = 100;

type IssueRow = { id: string; ref: string; title: string; description: string; area: string | null; category: string; duration_text: string | null; affected_who: string | null; created_at: string };
type Stored = { issue_id: string; content_hash: string; level: AiPriority["level"]; reason: string; facts: Partial<AiPriority["facts"]> | null; emergency: boolean; decision: AiPriority["decision"]; final_level: AiPriority["finalLevel"]; sorted_at: string; decided_at: string | null };
type DbError = { code?: string; details?: string | null; message?: string };

/** The table or function is not in this database yet (migration 0317 not applied). */
const notReady = (e: DbError) => ["PGRST202", "PGRST205", "42883", "42P01"].includes(e.code ?? "");
const dbError = (e: DbError) => (notReady(e) ? new ApiError("unavailable", "The AI sort is not in the database yet.", { _: "not_ready" }) : fromDbError(e));
const chunks = <T,>(xs: T[]) => Array.from({ length: Math.ceil(xs.length / CHUNK) }, (_, i) => xs.slice(i * CHUNK, (i + 1) * CHUNK));

async function constituencyId(sb: SupabaseClient, key: string): Promise<string> {
  const { data } = await sb.from("constituencies").select("id").eq("key", key).maybeSingle();
  if (!data) throw new ApiError("not_found", "Constituency not found.");
  return (data as { id: string }).id;
}

/** Every open case of the area with what the sort sends. A part that cannot be read stops here: a wrong fingerprint would mean paying twice. */
async function openCases(sb: SupabaseClient, constituency: string): Promise<SortCase[]> {
  const { data, error } = await sb.from("issues").select(ISSUE_COLS).eq("constituency_id", constituency)
    .not("status", "in", CLOSED).order("created_at", { ascending: false }).limit(OPEN_MAX);
  if (error) throw dbError(error);
  const rows = (data ?? []) as unknown as IssueRow[];
  const photos = new Map<string, number>(), videos = new Map<string, number>(), affected = new Map<string, number>();
  for (const part of chunks(rows)) {
    const [media, counts] = await Promise.all([
      sb.from("issue_media").select("issue_id,media_type").in("issue_id", part.map((r) => r.id)).eq("upload_status", "ready").neq("scan_status", "infected"),
      sb.rpc("issue_affected_counts", { p_refs: part.map((r) => r.ref) }),
    ]);
    if (media.error) throw dbError(media.error);
    if (counts.error) throw dbError(counts.error);
    for (const m of (media.data ?? []) as { issue_id: string; media_type: string }[]) {
      const into = m.media_type === "video" ? videos : photos;
      into.set(m.issue_id, (into.get(m.issue_id) ?? 0) + 1);
    }
    for (const c of (counts.data ?? []) as { ref: string; affected_count: number }[]) affected.set(c.ref, c.affected_count);
  }
  return rows.map((r) => ({
    id: r.id, ref: r.ref, title: r.title, description: r.description, category: r.category, area: r.area, durationText: r.duration_text, affectedWho: r.affected_who,
    affectedCount: affected.get(r.ref) ?? 0, photos: photos.get(r.id) ?? 0, videos: videos.get(r.id) ?? 0,
  }));
}

async function storedFor(sb: SupabaseClient, cases: SortCase[]): Promise<Map<string, Stored>> {
  const out = new Map<string, Stored>();
  for (const part of chunks(cases)) {
    const { data, error } = await sb.from("ai_priorities").select(STORED_COLS).in("issue_id", part.map((c) => c.id));
    if (error) throw dbError(error);
    for (const s of (data ?? []) as unknown as Stored[]) out.set(s.issue_id, s);
  }
  return out;
}

const view = (s: Stored, c: SortCase): AiPriority => ({
  level: s.level, reason: s.reason,
  facts: { danger_words: s.facts?.danger_words ?? [], people_at_risk: s.facts?.people_at_risk ?? "", affected: s.facts?.affected ?? "", evidence: s.facts?.evidence ?? "" },
  // The fixed rules are asked again on today's text, so an emergency added after the sort is still shown first.
  emergency: s.emergency || detectEmergency(`${c.title}\n${c.description}`) !== null,
  decision: s.decision, finalLevel: s.final_level, sortedAt: s.sorted_at, decidedAt: s.decided_at, stale: s.content_hash !== contentHash(c),
});

const views = (cases: SortCase[], stored: Map<string, Stored>) =>
  Object.fromEntries(cases.flatMap((c) => { const s = stored.get(c.id); return s ? [[c.ref, view(s, c)]] : []; }));

/** What the queue page shows of earlier sorts. Reads only: it never calls a model. */
export async function loadAiSort(sb: SupabaseClient, constituencyKey: string): Promise<AiSort> {
  const area = await constituencyId(sb, KEY.parse(constituencyKey));
  const cases = await openCases(sb, area);
  const [stored, run] = await Promise.all([
    storedFor(sb, cases),
    sb.from("ai_priority_runs").select("finished_at,saved,model").eq("constituency_id", area).gt("saved", 0).order("finished_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (run.error) throw dbError(run.error);
  const r = run.data as { finished_at: string; saved: number; model: string | null } | null;
  return { items: views(cases, stored), lastRun: r ? { at: r.finished_at, saved: r.saved, model: r.model } : null };
}

const Body = z.strictObject({
  constituency: KEY,
  /** Cases staff ask to sort again although they did not change. */
  redo: z.array(z.string().regex(REF)).min(1).max(AI_SORT_CAP).optional(),
});

/**
 * POST /api/v1/office/ai-sort: the button. Sends the open cases of ONE office that have no up-to-date suggestion (newest first, at most 40)
 * and stores one suggestion each. It changes no case. If anything fails, nothing is stored and the queue keeps its order.
 */
export async function runAiSort(c: Ctx): Promise<AiSortResult> {
  const b = parse(Body, c.body);
  const area = await constituencyId(c.sb, b.constituency);
  if (!can(c.actor, "assign", { constituencyId: area, assignedTo: null })) throw new ApiError("forbidden", "You are not allowed to sort this office's cases.");
  const limit = await sharedRateLimit("ai-sort-office", b.constituency, 4);
  if (!limit.ok) throw new ApiError("rate_limited", "Too many requests. Try again shortly.", {}, { "Retry-After": String(limit.retryAfterSec) });

  const cases = await openCases(c.sb, area);
  const stored = await storedFor(c.sb, cases);
  const fresh = (x: SortCase) => stored.get(x.id)?.content_hash === contentHash(x);
  const asked = b.redo ? new Set(b.redo) : null;
  const waiting = cases.filter((x) => (asked ? asked.has(x.ref) : !fresh(x)));
  const batch = waiting.slice(0, AI_SORT_CAP);
  const unsorted = cases.filter((x) => !fresh(x)).length;
  if (batch.length === 0) return { sorted: 0, left: unsorted, items: views(cases, stored), lastRun: null };
  if (!aiAvailable()) throw new ApiError("unavailable", "The AI is not configured on this server.", { _: "no_key" });

  // The database checks the permission again, refuses a second sort at the same time and counts the daily cap, all before any model call.
  const begun = await c.sb.rpc("begin_ai_priority_run", { p_constituency: b.constituency, p_count: batch.length });
  if (begun.error) throw dbError(begun.error);
  const run = begun.data as string;
  const local = localProvider();
  const model = local ? localName(local) : defaultModel();
  const finish = async (rows: unknown[]) => {
    const r = await c.sb.rpc("finish_ai_priority_run", { p_run: run, p_model: rows.length ? model : null, p_prompt_version: rows.length ? PRIORITY_SORT_V1.version : null, p_rows: rows });
    if (r.error) throw dbError(r.error);
  };

  const result = await sortWithModel(batch, async (input, count) => {
    // storeOutput false: the answer quotes the reports, and report text is not copied into the model-call log.
    const out = await runAgent({ agent: "triage", prompt: PRIORITY_SORT_V1, schema: SortOut, input, storeOutput: false, maxTokens: maxTokensFor(count), timeoutMs: 45_000,
      actorId: c.user!.id, requestId: c.rid, tool: { name: "submit_priorities", description: "Return one level, reason and the facts used for every case id." } });
    return out.ok ? { ok: true, data: out.data } : { ok: false, reason: out.reason };
  });
  if (!result.ok) {
    await finish([]).catch(() => {});
    throw new ApiError("unavailable", "The AI sort did not finish. Nothing was saved.", { _: result.reason });
  }
  await finish(result.rows.map((r) => ({ issue_id: r.issue_id, content_hash: r.content_hash, level: r.level, reason: r.reason, facts: r.facts, emergency: r.emergency })));

  const after = await storedFor(c.sb, cases);
  const left = cases.filter((x) => after.get(x.id)?.content_hash !== contentHash(x)).length;
  const at = new Date().toISOString();
  return { sorted: result.rows.length, left, items: views(cases, after), lastRun: { at, saved: result.rows.length, model } };
}

const Decision = z.strictObject({ decision: z.enum(["accept", "change", "ignore"]), level: z.enum(LEVELS as [string, ...string[]]).optional() });
const DB_DECISION = { accept: "accepted", change: "changed", ignore: "ignored" } as const;

/** POST /api/v1/office/ai-sort/{ref}/decision: a person accepts, changes or ignores one suggestion. The database checks and audits it. */
export async function decideAiSort(c: Ctx): Promise<{ ref: string; decision: AiChoice; final_level: AiPriority["finalLevel"]; decided_at: string }> {
  const ref = c.params.ref ?? "";
  if (!REF.test(ref)) throw new ApiError("not_found", "Issue not found.");
  const b = parse(Decision, c.body);
  if (b.decision === "change" && !b.level) throw new ApiError("validation_failed", "Some fields are missing or invalid.", { level: "required" });
  const r = await c.sb.rpc("decide_ai_priority", { p_ref: ref, p_decision: DB_DECISION[b.decision], p_level: b.decision === "change" ? b.level : null });
  if (r.error) throw dbError(r.error);
  return r.data as { ref: string; decision: AiChoice; final_level: AiPriority["finalLevel"]; decided_at: string };
}
