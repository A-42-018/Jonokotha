import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ApiError, fromDbError, parse, type Ctx, type Result } from "./api";
import { checkRef } from "./ideas-questions";
import { BUCKET as PHOTO_BUCKET, prepareImage, scanForMalwareUrl } from "./media";
import { serviceClient } from "./supabase/service";
import { parseMp4, parseWebm, type ContainerFacts } from "./video-container";
import { flagState } from "./capabilities";
import { sniffVideoFile, sniffVideoMime } from "./video-sniff";

// Phase 5 / B5.6: video evidence on a report. Originals are kept exactly as sent (no transcoding: a private original is never rewritten),
// in a private bucket, with a size and type limit, a malware scan hook that fails closed, and a poster frame the device captures.
// Serverless functions cap request bodies at a few MB, so the video itself goes straight to storage on a signed upload URL;
// the server checks the stored object afterwards ("complete") and only then marks it ready.
export const VIDEO_BUCKET = "issue-video";
export const MAX_VIDEO_BYTES = 50_000_000;
export const MAX_VIDEO_SECONDS = 180;
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/3gpp"] as const;
const EXT: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/3gpp": "3gp" };
/** Chunk size of a resumable upload (Storage asks for exactly 6 MB chunks except the last). */
export const RESUMABLE_CHUNK = 6 * 1024 * 1024;

/** Container type from the first bytes (the declared type follows the file name and can lie). The rules live in `video-sniff.ts`, shared with the phone. */
export const sniffVideoType = (head: Uint8Array): (typeof VIDEO_TYPES)[number] | null => sniffVideoMime(head);

/** How much of the file the server reads: the start (and, for an MP4 whose index sits at the end, the end). The whole file is never downloaded (E3). */
export const READ_WINDOW = 4 * 1024 * 1024;

export type VideoCheck =
  | { ok: true; mime: (typeof VIDEO_TYPES)[number]; brand: string | null; hasAudio: boolean; durationSeconds: number | null }
  | { ok: false; field: "size" | "type" | "no_video" | "long" | "duration"; message: string };

/** The decision about a stored video, from what was read of it. Pure, so it is tested with tiny generated files. `claimed` is the browser's own duration figure. */
export function inspectVideo(head: Uint8Array, tail: Uint8Array | undefined, total: number, claimed: number | null): VideoCheck {
  if (total > MAX_VIDEO_BYTES || total < 1000) return { ok: false, field: "size", message: "The video must be between 1 KB and 50 MB." };
  const sniffed = sniffVideoFile(head.subarray(0, 64));
  if (!sniffed) return { ok: false, field: "type", message: "Only MP4, WebM, QuickTime or 3GP videos are accepted." };
  const facts: ContainerFacts | null = sniffed.mime === "video/webm" ? parseWebm(head) : parseMp4(head, tail, total);
  if (!facts || !facts.hasVideo) return { ok: false, field: "no_video", message: "The file has no readable video track." };
  const d = facts.durationSeconds;
  if (d !== null) {
    if (d > MAX_VIDEO_SECONDS + 2) return { ok: false, field: "long", message: `The video is longer than ${MAX_VIDEO_SECONDS} seconds.` };
    if (claimed && Math.abs(d - claimed) > Math.max(1, claimed * 0.2)) return { ok: false, field: "duration", message: "The video length does not match what was reported." };
  }
  return { ok: true, mime: sniffed.mime, brand: sniffed.brand, hasAudio: facts.hasAudio, durationSeconds: d };
}

/** Reads the start (and the end, when the file is bigger than the window) of a stored object with ranged requests on a signed URL. */
export async function readVideoWindows(url: string, doFetch: typeof fetch = fetch): Promise<{ head: Uint8Array; tail?: Uint8Array; total: number } | null> {
  const range = async (spec: string) => {
    const res = await doFetch(url, { headers: { Range: `bytes=${spec}` }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return null;
    const cr = /\/(\d+)\s*$/.exec(res.headers.get("content-range") ?? "");
    const buf = new Uint8Array(await res.arrayBuffer());
    const total = cr ? Number(cr[1]) : buf.length;                                   // a server without ranges answers 200 with the whole (bucket-capped) body
    return { buf, total };
  };
  const first = await range(`0-${READ_WINDOW - 1}`);
  if (!first) return null;
  const head = first.buf.length > READ_WINDOW ? first.buf.subarray(0, READ_WINDOW) : first.buf;
  if (first.total <= READ_WINDOW) return { head, total: first.total };
  const last = await range(`-${READ_WINDOW}`);
  return { head, tail: last && last.buf.length <= READ_WINDOW ? last.buf : undefined, total: first.total };
}

const Start = z.strictObject({
  mime_type: z.enum(VIDEO_TYPES), bytes: z.number().int().min(1000).max(MAX_VIDEO_BYTES, `at most ${MAX_VIDEO_BYTES} bytes`),
  duration_seconds: z.number().int().min(1).max(MAX_VIDEO_SECONDS), caption: z.string().trim().max(200).optional(),
});

/** Step 1: the reporter asks for an upload slot on their own issue. The row stays "awaiting_upload", private and pending review. */
export async function startVideo(c: Ctx): Promise<Result> {
  const b = parse(Start, c.body);
  const svc = serviceClient();
  if (!svc) throw new ApiError("unavailable", "Video storage is not configured on this server.");
  const { data: issue } = await c.sb.from("issues").select("id").eq("ref", checkRef(c.params.ref)).eq("reporter_id", c.user!.id).maybeSingle();
  if (!issue) throw new ApiError("not_found", "Issue not found.");
  // The daily limit (migration 0309). Before the migration is applied the function does not exist (42883) and the code carries on without it.
  const lim = await c.sb.rpc("video_start_allowed");
  if (lim.error && lim.error.code !== "42883" && lim.error.code !== "PGRST202") throw fromDbError(lim.error);
  if (!lim.error && lim.data === false) throw new ApiError("rate_limited", "You have started the most videos allowed for one day. Try again tomorrow.", { video: "daily_limit" }, { "Retry-After": "3600" });
  const path = `${issue.id}/${randomUUID()}.${EXT[b.mime_type]}`;
  const { data, error } = await c.sb.from("issue_media").insert({ issue_id: issue.id, uploader_id: c.user!.id, storage_path: path, media_type: "video", caption: b.caption || null,
    mime_type: b.mime_type, bytes: b.bytes, duration_seconds: b.duration_seconds, upload_status: "awaiting_upload" }).select("id").single();
  if (error) {
    if (error.code === "JK003") throw new ApiError("rule_not_met", "This issue already has a video.", { _: "video_limit" });
    throw fromDbError(error);
  }
  const up = await svc.storage.from(VIDEO_BUCKET).createSignedUploadUrl(path);
  if (up.error || !up.data) { await svc.from("issue_media").update({ upload_status: "rejected" }).eq("id", data.id); throw new ApiError("internal_error", "The upload could not be prepared."); }
  return { status: 201, data: { id: data.id, upload: { path, token: up.data.token, signed_url: up.data.signedUrl, method: "PUT", max_bytes: MAX_VIDEO_BYTES, ...(await resumableSlot(c, path)) }, next: "POST .../video/{id}/complete after uploading" } };
}

/**
 * Where a resumable upload goes, only while the server flag `video_resumable` is on (it starts off: the hosted-Storage test in docs/video.md has not been run).
 * The browser sends its own session token to this address; the insert-only storage policy of migration 0309 limits it to this one object.
 */
export async function resumableSlot(c: Ctx, path: string): Promise<{ resumable?: { endpoint: string; bucket: string; object_name: string; chunk_bytes: number } }> {
  const flag = await flagState(c.sb, "video_resumable").catch(() => null);
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!flag?.enabled || !base) return {};
  return { resumable: { endpoint: `${base.replace(/\/$/, "")}/storage/v1/upload/resumable`, bucket: VIDEO_BUCKET, object_name: path, chunk_bytes: RESUMABLE_CHUNK } };
}

/** The reporter's own video row on their own issue (RLS decides what the user may see; the service client does the storage work). */
async function ownVideo(c: Ctx, cols: string) {
  const id = z.uuid().safeParse(c.params.id);
  if (!id.success) throw new ApiError("not_found", "Not found.");
  const { data: issue } = await c.sb.from("issues").select("id").eq("ref", checkRef(c.params.ref)).eq("reporter_id", c.user!.id).maybeSingle();
  const { data: m } = issue ? await c.sb.from("issue_media").select(cols).eq("id", id.data).eq("issue_id", issue.id).eq("media_type", "video").maybeSingle() : { data: null };
  if (!m) throw new ApiError("not_found", "Video not found.");
  return { issue: issue!, m: m as unknown as Record<string, string | number | null> };
}

/**
 * Step 2: the server inspects the stored object and marks it ready or rejects it. It reads only the start (and, if needed, the end) of the file
 * with ranged requests: size, real container type and brand, a video track, the duration (checked against the cap and the browser's own figure),
 * and whether there is sound. Then the malware hook runs on a short-lived link; it fails closed when a scanner is configured.
 */
export async function completeVideo(c: Ctx): Promise<Result> {
  const svc = serviceClient();
  if (!svc) throw new ApiError("unavailable", "Video storage is not configured on this server.");
  const { m } = await ownVideo(c, "id,storage_path,mime_type,bytes,duration_seconds,upload_status");
  const path = String(m.storage_path);
  if (m.upload_status === "ready") return { data: { id: m.id, status: "ready" } };
  const reject = async (field: string, msg: string): Promise<never> => {
    await svc.storage.from(VIDEO_BUCKET).remove([path]);
    await svc.from("issue_media").update({ upload_status: "rejected" }).eq("id", m.id);
    throw new ApiError("validation_failed", msg, { video: field });
  };
  const signed = await svc.storage.from(VIDEO_BUCKET).createSignedUrl(path, 120);
  const win = signed.data?.signedUrl ? await readVideoWindows(signed.data.signedUrl) : null;
  if (!win) throw new ApiError("conflict", "The video has not been uploaded yet.", { video: "not_uploaded" });
  const r = inspectVideo(win.head, win.tail, win.total, typeof m.duration_seconds === "number" ? m.duration_seconds : null);
  if (!r.ok) return reject(r.field, r.message);
  let scan: "clean" | "not_scanned";
  try { scan = await scanForMalwareUrl(signed.data!.signedUrl); } catch (e) { await reject("rejected", "The file was rejected by the safety check."); throw e; }
  await svc.from("issue_media").update({ upload_status: "ready", mime_type: r.mime, bytes: win.total, scan_status: scan, content_hash: null, has_audio: r.hasAudio, container_brand: r.brand }).eq("id", m.id);
  return { data: { id: m.id, status: "ready", mime_type: r.mime, bytes: win.total, has_audio: r.hasAudio } };
}

/** Optional step 3: the poster frame, a small image captured on the device. Processed like a photo (EXIF removed, re-encoded) and kept in the photo bucket (G2). */
export async function videoPoster(c: Ctx): Promise<Result> {
  const svc = serviceClient();
  if (!svc) throw new ApiError("unavailable", "Video storage is not configured on this server.");
  const { issue, m } = await ownVideo(c, "id,storage_path,upload_status");
  if (m.upload_status !== "ready") throw new ApiError("not_found", "Video not found.");
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size < 100 || file.size > 1024 * 1024) throw new ApiError("validation_failed", "Send a poster image of at most 1 MB as the multipart field 'file'.", { file: "size" });
  const img = await prepareImage(new Uint8Array(await file.arrayBuffer()));
  const path = `${issue.id}/posters/${m.id}.jpg`;
  const up = await svc.storage.from(PHOTO_BUCKET).upload(path, img.bytes, { contentType: "image/jpeg", upsert: true });
  if (up.error) throw new ApiError("internal_error", "The poster could not be stored.");
  await svc.from("issue_media").update({ poster_path: path, width: img.width, height: img.height }).eq("id", m.id);
  return { data: { id: m.id, poster: true } };
}

/** The reporter takes back a video that was not made public: removes the stored objects and the row, so a failed or unwanted upload never blocks a new one (E2). */
export async function cancelVideo(c: Ctx): Promise<Result> {
  const svc = serviceClient();
  if (!svc) throw new ApiError("unavailable", "Video storage is not configured on this server.");
  const { m } = await ownVideo(c, "id,storage_path,poster_path,visibility");
  if (m.visibility === "public") throw new ApiError("rule_not_met", "A video the office made public cannot be taken back here.", { _: "video_public" });
  await svc.storage.from(VIDEO_BUCKET).remove([String(m.storage_path)]);
  if (m.poster_path) await svc.storage.from(String(m.poster_path).includes("/posters/") ? PHOTO_BUCKET : VIDEO_BUCKET).remove([String(m.poster_path)]);
  await svc.from("issue_media").delete().eq("id", m.id);
  return { data: { id: m.id, removed: true } };
}
