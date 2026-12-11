import type { SupabaseClient } from "@supabase/supabase-js";
import { BUCKET } from "./media";
import type { Loaded } from "./home-data";

/**
 * Results page and the "problems solved" counter (improvement plan rows 5-6).
 *
 * A result is shown only when it is VERIFIED: the issue is public, the office marked it resolved (or it was closed after
 * resolution), and there is at least one photo from before the fix and one from after it, each approved by the office for
 * public display. "Before" and "after" are decided by the photo's upload time against the issue's `resolved_at`.
 * Nothing here is invented: with no verified result the page says so.
 */

export const SOLVED = ["resolved", "closed"] as const;

/** How long the signed photo links stay valid. The page is rendered per request, so this only needs to cover one visit. */
const URL_TTL_SECONDS = 600;
/** How many recently resolved issues are checked for photos before giving up (keeps the query bounded). */
const SCAN_LIMIT = 80;

export interface ResultPhoto { url: string; caption: string | null; width: number | null; height: number | null }
export interface ResultItem {
  ref: string; title: string; category: string; area: string | null; createdAt: string; resolvedAt: string;
  days: number; note: string | null; isDemo: boolean; before: ResultPhoto; after: ResultPhoto;
}

/** Whole days between reporting and resolution (never negative). */
export const daysToFix = (createdAt: string, resolvedAt: string) =>
  Math.max(0, Math.round((new Date(resolvedAt).getTime() - new Date(createdAt).getTime()) / 86_400_000));

/** All-time count of public issues that are resolved or closed: the number on the Home page and at the top of /results. Sample reports are never counted. */
export async function loadSolvedCount(sb: SupabaseClient): Promise<Loaded<number>> {
  try {
    const { count, error } = await sb.from("public_cases").select("ref", { count: "exact", head: true }).in("status_detail", [...SOLVED]).eq("is_demo", false);
    if (error) return { ok: false };
    return { ok: true, data: count ?? 0 };
  } catch { return { ok: false }; }
}

interface IssueRow { id: string; ref: string; title: string; category: string; area: string | null; created_at: string; resolved_at: string | null; resolution_note: string | null; is_demo: boolean }
interface MediaRow { issue_id: string; storage_path: string; caption: string | null; width: number | null; height: number | null; created_at: string }

/** Splits an issue's public photos into the latest one before the fix and the first one after it. */
export function pickBeforeAfter(resolvedAt: string, media: MediaRow[]): { before: MediaRow; after: MediaRow } | null {
  const t = new Date(resolvedAt).getTime();
  const sorted = [...media].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const before = sorted.filter((m) => new Date(m.created_at).getTime() < t).at(-1);
  const after = sorted.find((m) => new Date(m.created_at).getTime() >= t);
  return before && after ? { before, after } : null;
}

/**
 * The most recently resolved verified results. Needs the service client (photos are read the same way the public issue page
 * reads them: only `visibility = public` and `moderation_status = approved`, on publicly visible issues).
 */
export async function loadResults(svc: SupabaseClient | null, limit = 12): Promise<Loaded<ResultItem[]>> {
  if (!svc) return { ok: false };
  try {
    const { data: issues, error } = await svc.from("issues")
      .select("id,ref,title,category,area,created_at,resolved_at,resolution_note,is_demo")
      .eq("public_visibility", true).in("status", [...SOLVED]).not("resolved_at", "is", null)
      .order("resolved_at", { ascending: false }).limit(SCAN_LIMIT);
    if (error) return { ok: false };
    const rows = (issues ?? []) as IssueRow[];
    if (!rows.length) return { ok: true, data: [] };
    const { data: media, error: mErr } = await svc.from("issue_media")
      .select("issue_id,storage_path,caption,width,height,created_at")
      .in("issue_id", rows.map((r) => r.id)).eq("media_type", "image").eq("visibility", "public").eq("moderation_status", "approved").eq("upload_status", "ready");
    if (mErr) return { ok: false };
    const byIssue = new Map<string, MediaRow[]>();
    for (const m of (media ?? []) as MediaRow[]) byIssue.set(m.issue_id, [...(byIssue.get(m.issue_id) ?? []), m]);

    const picked = rows.flatMap((r) => {
      const pair = pickBeforeAfter(r.resolved_at!, byIssue.get(r.id) ?? []);
      return pair ? [{ r, ...pair }] : [];
    }).slice(0, limit);
    if (!picked.length) return { ok: true, data: [] };

    const paths = picked.flatMap((p) => [p.before.storage_path, p.after.storage_path]);
    const { data: signed } = await svc.storage.from(BUCKET).createSignedUrls(paths, URL_TTL_SECONDS);
    const urls = new Map((signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));
    const photo = (m: MediaRow): ResultPhoto | null => {
      const url = urls.get(m.storage_path);
      return url ? { url, caption: m.caption, width: m.width, height: m.height } : null;
    };
    const data = picked.flatMap(({ r, before, after }) => {
      const b = photo(before), a = photo(after);
      if (!b || !a) return [];
      return [{ ref: r.ref, title: r.title, category: r.category, area: r.area, createdAt: r.created_at, resolvedAt: r.resolved_at!,
        days: daysToFix(r.created_at, r.resolved_at!), note: r.resolution_note, isDemo: r.is_demo, before: b, after: a }];
    });
    return { ok: true, data };
  } catch { return { ok: false }; }
}
