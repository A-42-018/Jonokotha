import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceClient } from "../supabase/service";
import { similarity } from "../store";
import { contentHash, embed, embeddingModel, embeddingsConfigured, EmbeddingError, issueEmbeddingText, toVector } from "./embeddings";
import { logAiRun } from "./log";
import { hashInput } from "./run";

/** Cosine similarity at or above which two reports in the same office and category are shown as possible duplicates. Tuned with the eval set (task 1.10). */
export const DUPLICATE_MIN_SCORE = Number(process.env.DUPLICATE_MIN_SCORE ?? 0.8);
/**
 * Word-overlap score above which the baseline shows a pair. Measured in `npm run eval` (see docs/aibc/eval-results.md); it is the same
 * rule the evaluation scores, so the number published for the baseline is the behaviour the office gets. Not a model: it misses reports that
 * describe the same problem in different words, and it can match two different problems that share words.
 */
export const BASELINE_MIN_SCORE = 0.35;
/** "embeddings" = model similarity; "baseline" = word overlap, used when no embeddings key is set. The office screen must say which. */
export type DuplicateMode = "embeddings" | "baseline";
export const duplicateMode = (): DuplicateMode => (embeddingsConfigured() ? "embeddings" : "baseline");

/**
 * Stores the embedding of one issue (redacted public text). Best-effort and idempotent: unchanged text is skipped, and any
 * failure only means the issue has no embedding yet, never that a report is lost. Server-only (service role).
 */
export async function indexIssue(issueId: string): Promise<"indexed" | "unchanged" | "skipped"> {
  const sb = serviceClient();
  if (!sb) return "skipped";
  const { data: issue } = await sb.from("issues").select("id,title,description,area").eq("id", issueId).maybeSingle();
  if (!issue) return "skipped";
  const text = issueEmbeddingText(issue), hash = contentHash(text), model = embeddingModel();
  const { data: cur } = await sb.from("issue_embeddings").select("content_hash").eq("issue_id", issueId).eq("model", model).maybeSingle();
  if (cur?.content_hash === hash) return "unchanged";
  const started = Date.now();
  try {
    const [v] = await embed([text]);
    await sb.from("issue_embeddings").upsert({ issue_id: issueId, model, embedding: toVector(v), content_hash: hash }, { onConflict: "issue_id,model" }).throwOnError();
    return "indexed";
  } catch (e) {
    if (e instanceof EmbeddingError && e.kind === "not_configured") return "skipped";
    await logAiRun({ agent: "duplicate", status: e instanceof EmbeddingError && e.kind === "timeout" ? "timeout" : "error", model, promptId: "embed", promptVersion: "v1", inputHash: hashInput(text),
      output: null, latencyMs: Date.now() - started, usage: null, costUsd: null, issueId, actorId: null, requestId: null, errorClass: e instanceof EmbeddingError ? e.kind : "error" });
    return "skipped";
  }
}

export interface DuplicateCandidate { suggestionId: string | null; issueId: string; ref: string; score: number; reasons: Record<string, unknown> }

/**
 * Candidates for one issue, for office staff. The search runs as the signed-in user (find_similar_issues checks scope), then
 * each candidate becomes a pending `ai_suggestions` row that the office can Accept, Edit or Dismiss. Calling it again does not
 * duplicate suggestions. Returns { candidates: [], available: false } when embeddings are not available, so the office
 * simply sees no suggestion and uses its manual search.
 */
export async function suggestDuplicates(sb: SupabaseClient, issueId: string, ctx: { actorId?: string | null; requestId?: string | null } = {}): Promise<{ available: boolean; mode: DuplicateMode; candidates: DuplicateCandidate[] }> {
  const svc = serviceClient();
  const started = Date.now(), mode = duplicateMode(), model = mode === "embeddings" ? embeddingModel() : "lexical-baseline";
  if (!svc) return { available: false, mode, candidates: [] };
  let rows: { issue_id: string; ref: string; score: number; reasons: Record<string, unknown> }[];
  if (mode === "embeddings") {
    await indexIssue(issueId);
    const { data, error } = await sb.rpc("find_similar_issues", { p_issue: issueId, p_limit: 5, p_min_score: DUPLICATE_MIN_SCORE });
    if (error) throw error;
    rows = (data ?? []) as typeof rows;
  } else rows = await baselineCandidates(sb, issueId);

  const runId = await logAiRun({ agent: "duplicate", status: "ok", model, promptId: mode === "embeddings" ? "duplicate-search" : "duplicate-baseline", promptVersion: "v1", inputHash: hashInput(issueId),
    output: rows.map((r) => ({ ref: r.ref, score: Number(r.score) })), latencyMs: Date.now() - started, usage: null, costUsd: null, issueId, actorId: ctx.actorId ?? null, requestId: ctx.requestId ?? null, errorClass: null });

  const { data: existing } = await svc.from("ai_suggestions").select("id,payload,decision").eq("target_type", "issue").eq("target_id", issueId).eq("suggestion_type", "duplicate");
  const have = new Map((existing ?? []).map((s) => [(s.payload as { master_id?: string }).master_id, s]));
  const candidates: DuplicateCandidate[] = [];
  for (const r of rows) {
    let suggestionId = have.get(r.issue_id)?.id ?? null;
    if (!suggestionId) {
      const { data: ins } = await svc.from("ai_suggestions").insert({
        ai_run_id: runId, target_type: "issue", target_id: issueId, suggestion_type: "duplicate",
        payload: { master_id: r.issue_id, master_ref: r.ref, score: Number(r.score), reasons: r.reasons }, confidence: Number(r.score),
        citations: [{ type: "issue", ref: r.ref }],
      }).select("id").single();
      suggestionId = ins?.id ?? null;
    }
    candidates.push({ suggestionId, issueId: r.issue_id, ref: r.ref, score: Number(r.score), reasons: r.reasons });
  }
  return { available: true, mode, candidates };
}

/**
 * Baseline when no embeddings key is set: word overlap between this report and the other public reports of the same office and category
 * that the signed-in staff member can already see (row-level security applies). Same shape as the model search, with `method` in the reasons.
 */
async function baselineCandidates(sb: SupabaseClient, issueId: string) {
  type Row = { id: string; ref: string; title: string; description: string; area: string | null; status: string; created_at: string; constituency_id: string | null; category_id: string | null };
  const cols = "id,ref,title,description,area,status,created_at,constituency_id,category_id";
  const { data: me } = await sb.from("issues").select(cols).eq("id", issueId).maybeSingle<Row>();
  if (!me || !me.constituency_id || !me.category_id) return [];
  const { data: peers } = await sb.from("issues").select(cols).eq("constituency_id", me.constituency_id).eq("category_id", me.category_id).eq("public_visibility", true)
    .not("status", "in", "(duplicate,rejected)").neq("id", me.id).order("created_at", { ascending: false }).limit(200).returns<Row[]>();
  const text = (r: Row) => [r.title, r.description, r.area ?? ""].filter(Boolean).join(" ");
  return (peers ?? []).map((p) => ({ p, score: similarity(text(me), text(p)) })).filter((x) => x.score > BASELINE_MIN_SCORE).sort((a, b) => b.score - a.score).slice(0, 5).map(({ p, score }) => ({
    issue_id: p.id, ref: p.ref, score: Math.round(Math.min(1, score) * 10_000) / 10_000,
    reasons: { method: "lexical_baseline", same_category: true, same_constituency: true, same_area_text: !!me.area && !!p.area && me.area.toLowerCase() === p.area.toLowerCase(),
      days_apart: Math.abs(Math.round((new Date(p.created_at).getTime() - new Date(me.created_at).getTime()) / 86_400_000)), master_candidate: !["duplicate", "rejected", "out_of_jurisdiction"].includes(p.status) },
  }));
}

/** Called right after a report is stored: index it, but never hold the citizen's request for more than a few seconds. */
export async function indexIssueByRef(ref: string, maxMs = 3000): Promise<void> {
  const sb = serviceClient();
  if (!sb) return;
  const work = (async () => {
    const { data } = await sb.from("issues").select("id").eq("ref", ref).maybeSingle();
    if (data) await indexIssue(data.id);
  })().catch(() => undefined);
  await Promise.race([work, new Promise((r) => setTimeout(r, maxMs))]);
}
