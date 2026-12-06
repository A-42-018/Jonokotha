import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { ApiError, parse } from "@/lib/api";
import { CATEGORIES } from "@/lib/categories";
import { KEY_RE } from "@/lib/constituency";
import { Lat, Lng } from "@/lib/geo";

/** Server side of the report screens' two helpers (migration 0098). Reads only; the database decides what may be shown. */

const Category = z.enum(CATEGORIES);

const ReplyQuery = z.object({
  constituency: z.string().regex(KEY_RE, "invalid"),
  category: Category,
});

/** The office's configured targets in hours, or `null` when no active policy exists (the screen then says so). Targets are goals, not promises. */
export async function replyTarget(sb: SupabaseClient, q: Record<string, string>) {
  const p = parse(ReplyQuery, q);
  const { data, error } = await sb.rpc("report_reply_target", { p_constituency: p.constituency, p_category: p.category });
  if (error) throw new ApiError("internal_error", "The reply target could not be read.");
  const row = Array.isArray(data) ? data[0] : data;
  return { target: row ? { ack_hours: Number(row.ack_target_hours), update_hours: Number(row.update_target_hours) } : null };
}

const SimilarQuery = z.object({
  lat: z.coerce.number().pipe(Lat),
  lng: z.coerce.number().pipe(Lng),
  category: Category,
});

export interface SimilarReport { ref: string; title: string; area: string; category: string; affected_count: number; filed_on: string }

/** Open public reports of the same type about 1 km around the point. Never private reports, never coordinates. */
export async function similarNearby(sb: SupabaseClient, q: Record<string, string>) {
  const p = parse(SimilarQuery, q);
  const { data, error } = await sb.rpc("report_nearby_similar", { p_lat: p.lat, p_lng: p.lng, p_category: p.category, p_limit: 3 });
  if (error) throw new ApiError("internal_error", "Similar reports could not be read.");
  const items: SimilarReport[] = (Array.isArray(data) ? data : []).map((r: Record<string, unknown>) => ({
    ref: String(r.ref), title: String(r.title ?? ""), area: String(r.area ?? ""), category: String(r.category ?? ""),
    affected_count: Number(r.affected_count ?? 0), filed_on: String(r.filed_on ?? ""),
  }));
  return { items };
}
