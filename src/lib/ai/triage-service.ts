import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError, rpc, type Ctx } from "../api";
import { can } from "../auth";
import { plainParts, triage, TRIAGE_VERSION, type Triage, type TriageInput } from "./triage";

const REF = /^[A-Za-z0-9-]{3,40}$/;
const ISSUE_COLS = "id,ref,title,description,area,category,constituency_id,assigned_to,lat,duration_text,affected_who";
type IssueRow = { id: string; ref: string; title: string; description: string; area: string | null; category: string; constituency_id: string | null; assigned_to: string | null; lat: number | null; duration_text: string | null; affected_who: string | null };

/** Photos and videos of issues that count as evidence: finished uploads that did not fail the safety check (G8). */
export type MediaCount = { photos: number; videos: number };
const countOf = (rows: { issue_id?: string; media_type: string }[] | null | undefined): MediaCount => {
  const n = { photos: 0, videos: 0 };
  for (const r of rows ?? []) if (r.media_type === "video") n.videos++; else n.photos++;
  return n;
};

const toInput = (i: IssueRow, media: MediaCount, affected: number, modelConfidence: number | null): TriageInput => ({
  title: i.title, description: i.description, category: i.category, area: i.area, hasLocation: i.lat != null, photos: media.photos, videos: media.videos, affectedCount: affected,
  durationText: i.duration_text, affectedWho: i.affected_who, modelConfidence,
});

async function affectedCounts(sb: SupabaseClient, refs: string[]) {
  const m = new Map<string, number>();
  if (!refs.length) return m;
  const { data } = await sb.rpc("issue_affected_counts", { p_refs: refs });
  for (const r of (data ?? []) as { ref: string; affected_count: number }[]) m.set(r.ref, r.affected_count);
  return m;
}

/**
 * Gauges for ONE case (staff only, read-only). Rules only: no model call, nothing stored, nothing changed.
 * If the copilot has already run on the case, its confidence is passed in and can only lower "how sure".
 */
export async function triageForIssue(c: Ctx, ref: string): Promise<Triage> {
  if (!REF.test(ref)) throw new ApiError("not_found", "Issue not found.");
  const { data } = await c.sb.from("issues").select(ISSUE_COLS).eq("ref", ref).maybeSingle();
  const i = data as IssueRow | null;
  if (!i) throw new ApiError("not_found", "Issue not found.");
  if (!can(c.actor, "update", { constituencyId: i.constituency_id, assignedTo: i.assigned_to })) throw new ApiError("forbidden", "You are not allowed to see the gauges for this issue.");
  const [{ data: media }, counts, { data: last }] = await Promise.all([
    c.sb.from("issue_media").select("media_type").eq("issue_id", i.id).eq("upload_status", "ready").neq("scan_status", "infected"),
    affectedCounts(c.sb, [i.ref]),
    c.sb.from("ai_suggestions").select("confidence").eq("target_type", "issue").eq("target_id", i.id).eq("suggestion_type", "copilot_summary").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const conf = last && typeof last.confidence === "number" ? last.confidence : null;
  return triage(toInput(i, countOf(media), counts.get(i.ref) ?? 0, conf));
}

export interface ShadowSummary {
  back_test: true; min_compared: number; rule_version: string | null; last_run_at: string | null;
  closed_total: number; checked: number; not_yet_checked: number; withheld: number; no_office_decision: number;
  compared: number; exact: number; within_one: number; exact_pct: number | null; within_one_pct: number | null;
  matrix: { predicted: string; office: string; n: number }[];
}
export interface ShadowDifference { ref: string; predicted: string; office: string; score: number; sure: number; ran_at: string }

/** Back-test numbers and the biggest differences, computed by the database (admin only). */
export async function shadowReport(c: Ctx): Promise<{ summary: ShadowSummary; differences: ShadowDifference[]; rules_now: string }> {
  const [summary, differences] = await Promise.all([rpc<ShadowSummary>(c.sb, "triage_shadow_summary"), rpc<ShadowDifference[]>(c.sb, "triage_shadow_differences", { p_limit: 20 })]);
  return { summary, differences: differences ?? [], rules_now: TRIAGE_VERSION };
}

/**
 * Shadow mode: runs the gauges on closed cases that have no back-test row yet and stores the result in triage_shadow ONLY.
 * It never updates an issue, never adds an event and never notifies anyone. The office's real decision is read by the database from the audit log.
 */
export async function runShadowBatch(c: Ctx, limit: number): Promise<{ checked: number; withheld: number; rules: string }> {
  if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Only administrators can run the back-test.");
  const pending = await rpc<{ issue_id: string; ref: string }[]>(c.sb, "triage_shadow_pending", { p_limit: limit });
  if (!pending?.length) return { checked: 0, withheld: 0, rules: TRIAGE_VERSION };
  const ids = pending.map((p) => p.issue_id);
  const [{ data: rows }, { data: media }, counts] = await Promise.all([
    c.sb.from("issues").select(ISSUE_COLS).in("id", ids),
    c.sb.from("issue_media").select("issue_id,media_type").in("issue_id", ids).eq("upload_status", "ready").neq("scan_status", "infected"),
    affectedCounts(c.sb, pending.map((p) => p.ref)),
  ]);
  const byIssue = new Map<string, { issue_id: string; media_type: string }[]>();
  for (const m of (media ?? []) as { issue_id: string; media_type: string }[]) byIssue.set(m.issue_id, [...(byIssue.get(m.issue_id) ?? []), m]);
  let checked = 0, withheld = 0;
  for (const i of (rows ?? []) as IssueRow[]) {
    // No copilot confidence here: a back-test must not depend on whether someone happened to press the button.
    const r = triage(toInput(i, countOf(byIssue.get(i.id)), counts.get(i.ref) ?? 0, null));
    await rpc(c.sb, "record_triage_shadow", { p_issue: i.id, p_rule_version: r.version, p_score: r.serious, p_sure: r.sure, p_level: r.level, p_withheld: r.withheld, p_parts: plainParts(r.parts) });
    checked++; if (r.withheld) withheld++;
  }
  return { checked, withheld, rules: TRIAGE_VERSION };
}
