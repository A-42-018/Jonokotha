import type { SupabaseClient } from "@supabase/supabase-js";

/** Removes the objects `run_retention` and `sweep_stale_video_uploads` name, in both buckets (photos and posters in issue-media, videos in issue-video) (G3). */
export async function purgeStorage(sb: SupabaseClient, result: { storage_paths?: string[]; video_paths?: string[] } | null | undefined): Promise<{ photos_removed: number; videos_removed: number }> {
  const photos = result?.storage_paths ?? [];
  const videos = result?.video_paths ?? [];
  let p = 0, v = 0;
  if (photos.length) p = (await sb.storage.from("issue-media").remove(photos)).data?.length ?? 0;
  if (videos.length) v = (await sb.storage.from("issue-video").remove(videos)).data?.length ?? 0;
  return { photos_removed: p, videos_removed: v };
}
