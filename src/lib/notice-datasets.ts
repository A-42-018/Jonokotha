import type { SupabaseClient } from "@supabase/supabase-js";
import { fromDbError } from "./api";

/** Rows of the four open datasets added by 0307, read from the public views only. Served by the existing open-data route, behind the `open_data` flag. */
const SETS = {
  "gov-notices": { view: "public_notices", cols: "ref,kind,issuer_slug,title_bn,title_en,memo_no,issued_on,closes_at,published_at,scope_level,state_label,source_url,is_sample:is_demo", order: "ref" },
  "gov-bodies": { view: "public_gov_bodies", cols: "slug,kind,level,parent_slug,name_bn,name_en,website_url,source_url,source_checked_at,is_sample:is_demo", order: "slug" },
  "gov-office-holders": { view: "public_gov_office_holders", cols: "body_slug,title,name_bn,name_en,term_start,term_end,source_url,source_checked_at,is_sample:is_demo", order: "body_slug" },
  "area-events": { view: "public_area_events", cols: "ref,constituency_key,kind,title,starts_at,ends_at,status,source_url,is_sample:is_demo", order: "ref" },
} as const;
export type NoticeDataset = keyof typeof SETS;
export const isNoticeDataset = (slug: string): slug is NoticeDataset => Object.hasOwn(SETS, slug);
export const MAX_DATASET_ROWS = 5000;

/** `constituency` narrows area events only; the other three are not lists of places. */
export async function noticeDatasetRows(sb: SupabaseClient, slug: NoticeDataset, constituency?: string): Promise<Record<string, unknown>[]> {
  const set = SETS[slug];
  let sel = sb.from(set.view as string).select(set.cols as string).order(set.order).limit(MAX_DATASET_ROWS);
  if (constituency && slug === "area-events") sel = sel.eq("constituency_key", constituency);
  const { data, error } = await sel;
  if (error) throw fromDbError(error);
  return (data ?? []) as unknown as Record<string, unknown>[];
}
