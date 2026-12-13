import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError, fromDbError } from "./api";
import { sniffImageType } from "./image";
import { serviceClient } from "./supabase/service";

export const BUCKET = "issue-media";
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_EDGE = 1600;

/**
 * Prepares an uploaded photo for storage: type decided by content, orientation applied, then re-encoded as JPEG at a
 * bounded size. Re-encoding drops all metadata (EXIF, GPS, camera, software), so no stored derivative can reveal where
 * it was taken. Throws 422 for anything that is not a decodable JPEG, PNG or WebP.
 */
export async function prepareImage(input: Uint8Array): Promise<{ bytes: Buffer; width: number; height: number; hash: string }> {
  if (!sniffImageType(input.subarray(0, 12))) throw new ApiError("validation_failed", "Only JPEG, PNG or WebP photos are accepted.", { file: "type" });
  try {
    const { data, info } = await sharp(input, { limitInputPixels: 50_000_000, failOn: "error" })
      .rotate().resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality: 80, mozjpeg: true }).toBuffer({ resolveWithObject: true });
    return { bytes: data, width: info.width, height: info.height, hash: createHash("sha256").update(data).digest("hex") };
  } catch {
    throw new ApiError("validation_failed", "The photo could not be read.", { file: "unreadable" });
  }
}

/** Optional malware-scan hook. MALWARE_SCAN_URL receives the bytes (POST) and answers {"clean": true|false}. If it is set it fails closed. */
export async function scanForMalware(bytes: Uint8Array): Promise<"clean" | "not_scanned"> {
  const url = process.env.MALWARE_SCAN_URL;
  if (!url) return "not_scanned";
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/octet-stream", ...(process.env.MALWARE_SCAN_TOKEN ? { authorization: `Bearer ${process.env.MALWARE_SCAN_TOKEN}` } : {}) }, body: bytes as BodyInit, signal: AbortSignal.timeout(10_000) });
    const j = (await res.json().catch(() => null)) as { clean?: boolean } | null;
    if (res.ok && j?.clean === true) return "clean";
    // An error status means the scanner could not look: still refused, but it is not a verdict on the file.
    if (!res.ok) throw new ApiError("unavailable", "The safety check is unavailable. Try again later.");
    throw new ApiError("validation_failed", "The file was rejected by the safety check.", { file: "rejected" });
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError("unavailable", "The safety check is unavailable. Try again later.");
  }
}

export async function uploadIssuePhoto(sb: SupabaseClient, issue: { id: string }, userId: string, file: Uint8Array, caption: string | null) {
  const svc = serviceClient();
  if (!svc) throw new ApiError("unavailable", "Photo storage is not configured on this server.");
  const img = await prepareImage(file);
  const scan = await scanForMalware(img.bytes);
  const path = `${issue.id}/${randomUUID()}.jpg`;
  const up = await svc.storage.from(BUCKET).upload(path, img.bytes, { contentType: "image/jpeg", upsert: false });
  if (up.error) throw new ApiError("internal_error", "The photo could not be stored.");
  // Inserted as the user: RLS requires the owner, private visibility and pending moderation; a trigger caps photos per issue.
  const { data, error } = await sb.from("issue_media").insert({
    issue_id: issue.id, uploader_id: userId, storage_path: path, media_type: "image", caption, mime_type: "image/jpeg",
    bytes: img.bytes.length, width: img.width, height: img.height, content_hash: img.hash, scan_status: scan === "clean" ? "clean" : "not_scanned",
  }).select("id").single();
  if (error) {
    await svc.storage.from(BUCKET).remove([path]);
    if (error.code === "JK003") throw new ApiError("rule_not_met", "This issue already has the maximum number of photos.", { _: "media_limit" });
    throw fromDbError(error);
  }
  return { id: data.id as string, width: img.width, height: img.height, bytes: img.bytes.length, visibility: "private", moderation_status: "pending" };
}

export const PHOTO_URL_SECONDS = 300;
/** Video links last an hour so a paused clip can be resumed (E4); photos stay at five minutes. */
export const VIDEO_URL_SECONDS = 3600;

/**
 * Photos and videos of an issue with short-lived signed URLs (photos 5 minutes, videos 1 hour). The reporter and in-scope office see all ready, clean
 * items; everyone else sees only items the office approved for public display on a publicly visible issue. Items that failed the safety check are
 * never listed. Posters live in the photo bucket (G2).
 */
export async function listIssueMedia(sb: SupabaseClient, ref: string) {
  const svc = serviceClient();
  if (!svc) return [];
  const { data: priv } = await sb.from("issues").select("id").eq("ref", ref).maybeSingle();      // RLS: reporter or office scope only
  const all = !!priv;
  let issueId = priv?.id as string | undefined;
  if (!issueId) {
    const { data: pub } = await svc.from("issues").select("id").eq("ref", ref).eq("public_visibility", true).maybeSingle();
    issueId = pub?.id;
  }
  if (!issueId) return [];
  let q = svc.from("issue_media").select("id,storage_path,caption,width,height,visibility,moderation_status,created_at,media_type,duration_seconds,poster_path,bytes,mime_type,has_audio,scan_status").eq("issue_id", issueId).eq("upload_status", "ready").neq("scan_status", "infected").order("created_at");
  if (!all) q = q.eq("visibility", "public").eq("moderation_status", "approved");
  const { data: rows } = await q;
  // Engineer photos (migration 0320) stay hidden from the reporter until the office publishes them. The reporter may read the issue above,
  // so which unpublished work photos this viewer may see is asked of the database with the viewer's own session (row level security).
  const { data: work } = await svc.from("issue_media").select("id,phase").eq("issue_id", issueId).neq("phase", "report");
  const phaseOf = new Map((work ?? []).map((w) => [w.id as string, w.phase as "progress" | "completion"]));
  const mine = all && phaseOf.size ? (await sb.from("issue_media").select("id").eq("issue_id", issueId).neq("phase", "report")).data ?? [] : [];
  const allowed = new Set(mine.map((m) => m.id as string));
  const ready = (rows ?? []).filter((r) => (r.media_type !== "video" || r.moderation_status !== "rejected")
    && (!phaseOf.has(r.id) || allowed.has(r.id) || (r.visibility === "public" && r.moderation_status === "approved")));
  if (!ready.length) return [];
  const sign = async (bucket: string, paths: string[], seconds: number) => new Map(paths.length ? ((await svc.storage.from(bucket).createSignedUrls(paths, seconds)).data ?? []).map((s) => [s.path, s.signedUrl]) : []);
  const videos = ready.filter((r) => r.media_type === "video");
  const photoPaths = [...ready.filter((r) => r.media_type !== "video").map((r) => r.storage_path), ...videos.flatMap((r) => (r.poster_path?.includes("/posters/") ? [r.poster_path] : []))];
  const photoUrls = await sign(BUCKET, photoPaths, PHOTO_URL_SECONDS);
  const videoUrls = await sign("issue-video", videos.map((r) => r.storage_path), VIDEO_URL_SECONDS);
  return ready.map((r) => r.media_type === "video"
    ? { id: r.id, type: "video" as const, url: videoUrls.get(r.storage_path) ?? null, poster_url: r.poster_path ? photoUrls.get(r.poster_path) ?? null : null, duration_seconds: r.duration_seconds as number | null,
        bytes: r.bytes as number | null, mime_type: r.mime_type as string | null, has_audio: r.has_audio as boolean | null, caption: r.caption, width: r.width, height: r.height,
        ...(all ? { visibility: r.visibility, moderation_status: r.moderation_status } : {}) }
    : { id: r.id, type: "image" as const, url: photoUrls.get(r.storage_path) ?? null, caption: r.caption, width: r.width, height: r.height, phase: phaseOf.get(r.id) ?? ("report" as const), ...(all ? { visibility: r.visibility, moderation_status: r.moderation_status } : {}) });
}

/** The old name, kept so existing callers keep working: it now returns videos as well, each with `type`. */
export const listIssuePhotos = listIssueMedia;

/**
 * Malware scan for a file that is already in storage, by short-lived link (nothing is downloaded here). Fails closed: with a scanner configured,
 * anything but a clean answer rejects the file. With no scanner it answers "not_scanned" (the `media_scan` job scans it when one appears).
 * P5-6 plugs the real provider in here: MALWARE_SCAN_URL receives {"url": "..."} and answers {"clean": true|false}.
 */
export async function scanForMalwareUrl(url: string): Promise<"clean" | "not_scanned"> {
  const scanner = process.env.MALWARE_SCAN_URL;
  if (!scanner) return "not_scanned";
  try {
    const res = await fetch(scanner, { method: "POST", headers: { "content-type": "application/json", ...(process.env.MALWARE_SCAN_TOKEN ? { authorization: `Bearer ${process.env.MALWARE_SCAN_TOKEN}` } : {}) }, body: JSON.stringify({ url }), signal: AbortSignal.timeout(15_000) });
    const j = (await res.json().catch(() => null)) as { clean?: boolean } | null;
    if (res.ok && j?.clean === true) return "clean";
    // An error status means the scanner could not look: still refused, but it is not a verdict on the file.
    if (!res.ok) throw new ApiError("unavailable", "The safety check is unavailable. Try again later.");
    throw new ApiError("validation_failed", "The file was rejected by the safety check.", { file: "rejected" });
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError("unavailable", "The safety check is unavailable. Try again later.");
  }
}
