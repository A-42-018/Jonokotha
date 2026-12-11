import type { SupabaseClient } from "@supabase/supabase-js";
import { DEMO_CONSTITUENCY } from "./demo-data";
import { IN_PROGRESS, MIN_GROUP, RESOLVED, type Loaded } from "./home-data";

/** The printed sheets of one area (BM-5, specs/001-area-report-card). Public data only, read as a visitor. */

export const RECENT_DAYS = 90;
export interface SheetRow { reported: number | null; working: number | null; solved: number | null }
export interface SheetArea { nameBn: string; nameEn: string; sample: boolean }

/**
 * A count under five is not shown. Nor may a reader get a small group by subtraction: while what is left after the shown parts
 * is one to four reports, the smallest shown part is hidden too.
 */
export function hideRow(reported: number, working: number, solved: number): SheetRow {
  if (reported < MIN_GROUP) return { reported: null, working: null, solved: null };
  const parts = { working: working < MIN_GROUP ? null : working, solved: solved < MIN_GROUP ? null : solved };
  for (;;) {
    const left = reported - (parts.working ?? 0) - (parts.solved ?? 0);
    if (left === 0 || left >= MIN_GROUP) return { reported, ...parts };
    const [smallest] = (["working", "solved"] as const).filter((k) => parts[k] !== null).sort((a, b) => parts[a]! - parts[b]!);
    if (!smallest) return { reported, ...parts };
    parts[smallest] = null;
  }
}

/** The last 90 days and all time. Sample reports are never counted. */
export async function loadReportCard(sb: SupabaseClient, key: string, now = new Date()): Promise<Loaded<{ recent: SheetRow; all: SheetRow }>> {
  const row = async (since?: string) => {
    const base = () => {
      const q = sb.from("public_cases").select("ref", { count: "exact", head: true }).eq("constituency_key", key).eq("is_demo", false);
      return since ? q.gte("created_at", since) : q;
    };
    const res = await Promise.all([base(), base().in("status_detail", [...IN_PROGRESS]), base().in("status_detail", [...RESOLVED])]);
    if (res.some((r) => r.error)) throw new Error("count failed");
    const [reported, working, solved] = res.map((r) => r.count ?? 0);
    return hideRow(reported, working, solved);
  };
  try {
    const [recent, all] = await Promise.all([row(new Date(now.getTime() - RECENT_DAYS * 86_400_000).toISOString()), row()]);
    return { ok: true, data: { recent, all } };
  } catch { return { ok: false }; }
}

/** The area's names, or null when there is no such area. A failed read is a failure, not "no such area". */
export async function loadSheetArea(sb: SupabaseClient, key: string): Promise<Loaded<SheetArea | null>> {
  if (key === DEMO_CONSTITUENCY.id) return { ok: true, data: { nameBn: DEMO_CONSTITUENCY.nameBn, nameEn: DEMO_CONSTITUENCY.nameEn, sample: true } };
  try {
    const { data, error } = await sb.from("constituencies").select("name_bn,name_en,is_demo").eq("key", key).eq("is_active", true).maybeSingle();
    if (error) return { ok: false };
    return { ok: true, data: data ? { nameBn: data.name_bn, nameEn: data.name_en, sample: !!data.is_demo } : null };
  } catch { return { ok: false }; }
}

/** The site's own address for a printed link: the configured one, else the one this request came to. */
export function siteOrigin(h: { get(name: string): string | null }): string {
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return (process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${host}`).replace(/\/+$/, "");
}
