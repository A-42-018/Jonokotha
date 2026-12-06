import type { SupabaseClient } from "@supabase/supabase-js";
import { checkFiling } from "./sign";

export type VerifyState = "authentic" | "withdrawn" | "cannot_verify";
export interface VerifyResult {
  state: VerifyState;
  /** Only set for authentic or withdrawn. A private report has no category, area or status. */
  ref?: string; filed_on?: string; is_public?: boolean; category?: string | null; area?: string | null; status?: string | null;
}
const REF = /^[A-Za-z0-9-]{3,40}$/;

/** The same answer for "no such report", "wrong signature" and "not configured": a checker learns nothing about which references exist. */
export async function verifyReceipt(sb: SupabaseClient, ref: string, sig: string): Promise<VerifyResult> {
  if (!REF.test(ref) || !sig) return { state: "cannot_verify" };
  const { data, error } = await sb.rpc("receipt_lookup", { p_ref: ref });
  const row = (Array.isArray(data) ? data[0] : data) as { ref: string; filed_on: string; is_public: boolean; category: string | null; area: string | null; status: string | null; withdrawn: boolean } | undefined;
  if (error || !row || !checkFiling(row.ref, row.filed_on, sig)) return { state: "cannot_verify" };
  return { state: row.withdrawn ? "withdrawn" : "authentic", ref: row.ref, filed_on: row.filed_on, is_public: row.is_public, category: row.category, area: row.area, status: row.status };
}

/** The signed receipt parts for a report. Only the person who filed it gets them: the base table is read under RLS and the reporter must be the caller. */
export async function ownFiling(sb: SupabaseClient, userId: string, ref: string): Promise<{ ref: string; filed_on: string } | null> {
  if (!REF.test(ref)) return null;
  const { data: mine } = await sb.from("issues").select("ref").eq("ref", ref).eq("reporter_id", userId).maybeSingle();
  if (!mine) return null;
  const { data } = await sb.rpc("receipt_lookup", { p_ref: ref });
  const row = (Array.isArray(data) ? data[0] : data) as { ref: string; filed_on: string } | undefined;
  return row ? { ref: row.ref, filed_on: row.filed_on } : null;
}
