import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError, fromDbError } from "@/lib/api";

/** WP 10: reads for the tamper-evident history. The database decides: every function checks the caller itself (docs/aibc/tamper-evident-history.md). */

export interface Fingerprint {
  day: string; cutoff_at: string; case_count: number; event_count: number; heads_digest: string; prev_fingerprint: string; fingerprint: string; computed_at: string;
}
const REF = /^[A-Za-z0-9-]{3,40}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Public: the daily fingerprints (counts and hashes only) and the day the chain started. */
export async function publicFingerprints(sb: SupabaseClient, limit: number) {
  const n = Math.min(Math.max(Math.trunc(limit) || 60, 1), 400);
  const [fps, meta] = await Promise.all([
    sb.from("chain_fingerprints").select("day,cutoff_at,case_count,event_count,heads_digest,prev_fingerprint,fingerprint,computed_at").order("day", { ascending: false }).limit(n),
    sb.from("chain_meta").select("value").eq("key", "chain_started_at").maybeSingle(),
  ]);
  if (fps.error) throw new ApiError("unavailable", "The fingerprints could not be read.");
  return { chain_started_at: (meta.data as { value: string } | null)?.value ?? null, fingerprints: (fps.data ?? []) as Fingerprint[] };
}

/** Administrators: the export the offline checker reads ({events, fingerprints}). `issue` is a case reference or id; omit for whole cases from `after`. */
export async function exportChain(sb: SupabaseClient, q: { issue?: string | null; after?: string | null; cases?: number }) {
  let issueId: string | null = null;
  if (q.issue) {
    if (UUID.test(q.issue)) issueId = q.issue;
    else if (REF.test(q.issue)) {
      const { data } = await sb.from("issues").select("id").eq("ref", q.issue).maybeSingle();
      if (!data) throw new ApiError("not_found", "Issue not found.");
      issueId = (data as { id: string }).id;
    } else throw new ApiError("validation_failed", "Invalid issue.", { issue: "invalid" });
  }
  if (q.after && !UUID.test(q.after)) throw new ApiError("validation_failed", "Invalid page marker.", { after: "invalid" });
  const { data, error } = await sb.rpc("export_issue_chain", { p_issue: issueId, p_after_issue: q.after ?? null, p_cases: q.cases ?? 500 });
  if (error) throw fromDbError(error);
  const events = (data ?? []) as { issue_id: string }[];
  const fps = await publicFingerprints(sb, 400);
  return { events, fingerprints: [...fps.fingerprints].reverse(), next_after: events.length ? events[events.length - 1].issue_id : null };
}

export interface Openers { since: string | null; roles: { role: string; opens: number; first_on: string; last_on: string }[] }

/** The reporter's own report: who (by role) opened it. Anyone else gets "not found", the same as for a report that does not exist. */
export async function issueOpeners(sb: SupabaseClient, ref: string): Promise<Openers> {
  if (!REF.test(ref)) throw new ApiError("not_found", "Report not found.");
  const { data, error } = await sb.rpc("issue_openers", { p_ref: ref });
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError("not_found", "Report not found.");
  return data as Openers;
}

/** Called when office staff open a case. Best effort: the staff read never fails because of it. */
export async function noteCaseOpen(sb: SupabaseClient, ref: string): Promise<void> {
  try { await sb.rpc("record_case_open", { p_ref: ref }); } catch { /* the log is a courtesy to the citizen, not a gate */ }
}
