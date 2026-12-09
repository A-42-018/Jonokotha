import { api, ApiError } from "@/lib/api-client";
import { demoOnBrowser } from "@/lib/demo-mode";
import { sniffVideoMime, type VideoMime } from "@/lib/video-sniff";

/**
 * Video evidence on the phone side (WP 17a). The limits below must equal the server's (`src/lib/video.ts`; a unit test compares them). The
 * server checks again after the upload: size, the real container type read from the first bytes, and a malware hook that fails closed.
 * Nothing is transcoded: the original is stored exactly as sent, so there is no clip trimming here.
 */
export const MAX_VIDEO_BYTES = 50_000_000;
export const MAX_VIDEO_SECONDS = 180;
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/3gpp"];

export type VideoProblem = "type" | "size" | "long" | "unreadable";

/** Container type from the first bytes (the declared type follows the file name and can lie). The same rule as the server: `video-sniff.ts`. */
export const sniffVideo = (head: Uint8Array): VideoMime | null => sniffVideoMime(head);

/** Length in seconds from the file's own header, read on the phone. Rejects when the browser cannot read it within ten seconds. */
export function readVideoDuration(file: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    const done = (fn: () => void) => { clearTimeout(timer); URL.revokeObjectURL(url); v.removeAttribute("src"); fn(); };
    const timer = setTimeout(() => done(() => reject(new Error("timeout"))), 10_000);
    v.preload = "metadata";
    v.onloadedmetadata = () => done(() => (Number.isFinite(v.duration) && v.duration > 0 ? resolve(v.duration) : reject(new Error("no duration"))));
    v.onerror = () => done(() => reject(new Error("unreadable")));
    v.src = url;
  });
}

export interface CheckedVideo { file: File; mime: (typeof VIDEO_TYPES)[number]; seconds: number }

/** Size, real type and length, before anything is sent. Returns the problem or the checked video. */
export async function checkVideo(file: File, readDuration: (f: Blob) => Promise<number> = readVideoDuration): Promise<{ problem: VideoProblem } | { video: CheckedVideo }> {
  if (file.size > MAX_VIDEO_BYTES) return { problem: "size" };
  if (file.size < 1000) return { problem: "unreadable" };
  const mime = sniffVideo(new Uint8Array(await file.slice(0, 64).arrayBuffer()));
  if (!mime) return { problem: "type" };
  let seconds: number;
  try { seconds = await readDuration(file); } catch { return { problem: "unreadable" }; }
  if (seconds > MAX_VIDEO_SECONDS) return { problem: "long" };
  return { video: { file, mime, seconds: Math.max(1, Math.round(seconds)) } };
}

interface SlotResumable { endpoint: string; bucket: string; object_name: string; chunk_bytes: number }
interface Slot { id: string; upload: { signed_url: string; path?: string; resumable?: SlotResumable } }

/** What a resumable upload needs from the page: the person's session token and the project's public key. Both stay in the browser and go only to the storage address the server named. */
export interface ResumableEnv { accessToken: () => Promise<string | null>; anonKey: string | undefined; store: { get(k: string): string | null; set(k: string, v: string): void; del(k: string): void } | null }
export interface UploadOptions {
  onProgress?: (sent: number, total: number) => void;
  signal?: AbortSignal;
  /** Without this the upload is the plain signed one (default). */
  resumable?: ResumableEnv;
  /** Waits (ms) between tries of the resumable path. Default: 0, 1, 3, 5, 10, 20 seconds. Tests pass `[]`. */
  retryDelays?: number[];
  /** A stable key (the media queue id): a second call with the same key carries on with the same slot and the same upload instead of starting again. */
  key?: string;
}

/** `localStorage` under one prefix, for remembering an unfinished upload across a reload. Null when the browser blocks storage. */
export function localTusStore(): ResumableEnv["store"] {
  try {
    const ls = window.localStorage, p = "jonokotha:video-upload:";
    return { get: (k) => ls.getItem(p + k), set: (k, v) => { try { ls.setItem(p + k, v); } catch { /* full or blocked */ } }, del: (k) => ls.removeItem(p + k) };
  } catch { return null; }
}

/** A small JPEG of one frame, captured on the phone (at most 640 px wide). Null when the browser cannot draw the video; the poster is optional. */
export async function makePoster(file: Blob, seconds: number): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.muted = true; v.preload = "auto"; v.playsInline = true; v.src = url;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), 8000);
      v.onloadeddata = () => { v.currentTime = Math.min(1, Math.max(0, seconds / 2)); };
      v.onseeked = () => { clearTimeout(timer); resolve(); };
      v.onerror = () => { clearTimeout(timer); reject(new Error("unreadable")); };
    });
    const w = Math.min(640, v.videoWidth || 640);
    const h = Math.round((w / (v.videoWidth || 640)) * (v.videoHeight || 360));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d")?.drawImage(v, 0, 0, w, h);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.7));
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}

/**
 * Sends one video to the reporter's own issue: asks for an upload slot, puts the file straight to storage (request bodies on the server are too
 * small for video), then asks the server to check the stored file. The video stays private and waits for office review, like photos.
 * The file goes with its real type (Android often leaves `File.type` empty, which storage then refuses: E1). If anything fails after the slot was
 * made, the slot is cancelled so a retry is not blocked (E2). A poster frame is sent afterwards when the browser can make one (G2).
 *
 * NT-V2: when the server names a resumable address (flag `video_resumable`, off by default) and the page passes `opts.resumable`, the file goes in 6 MB chunks and
 * a cut connection carries on from where it stopped; any refusal of that path falls back to the plain signed upload of the same slot. With `opts.key` an unfinished
 * resumable upload is NOT cancelled when the signal is lost, so the next call with the same key resumes it.
 * Throws on any failure; the report itself is already sent by then.
 */
export async function uploadVideo(ref: string, v: CheckedVideo, caption = "", doFetch: typeof fetch = fetch, poster: (f: Blob, s: number) => Promise<Blob | null> = makePoster, opts: UploadOptions = {}): Promise<void> {
  const base = `/issues/${encodeURIComponent(ref)}/video`;
  const mem = opts.key && opts.resumable?.store ? opts.resumable.store : null;
  const memKey = opts.key ? `slot:${opts.key}` : "";
  const fresh = async () => (await api<Slot>(base, { body: { mime_type: v.mime, bytes: v.file.size, duration_seconds: v.seconds, ...(caption.trim() ? { caption: caption.trim().slice(0, 200) } : {}) } })).data;
  let slot: Slot | null = null;
  let carried = false;
  if (mem) { try { const saved = mem.get(memKey); if (saved) { slot = JSON.parse(saved) as Slot; carried = true; } } catch { mem.del(memKey); } }
  if (!slot) slot = await fresh();
  const forget = () => { if (mem) { mem.del(memKey); mem.del(`tus:${opts.key}`); } };
  /** Cancels the slot on the server (best effort) and forgets what was remembered. */
  const cancel = async (id: string) => { forget(); await api<unknown>(`${base}/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => undefined); };

  try {
    // Demo mode never touches storage: the simulated slot has no real address.
    if (!demoOnBrowser()) {
      let done = false;
      const rz = slot.upload.resumable;
      if (rz && opts.resumable) {
        const token = await opts.resumable.accessToken().catch(() => null);
        if (token && opts.resumable.anonKey) {
          const { tusUpload, TusError } = await import("@/lib/tus-lite");
          try {
            if (mem) mem.set(memKey, JSON.stringify(slot));
            await tusUpload(v.file, {
              endpoint: rz.endpoint, chunkSize: rz.chunk_bytes, fetch: doFetch, signal: opts.signal, onProgress: opts.onProgress, retryDelays: opts.retryDelays,
              headers: { authorization: `Bearer ${token}`, apikey: opts.resumable.anonKey, "x-upsert": "false" },
              metadata: { bucketName: rz.bucket, objectName: rz.object_name, contentType: v.mime, cacheControl: "3600" },
              store: mem ?? undefined, key: opts.key ? `tus:${opts.key}` : undefined,
            });
            done = true;
          } catch (e) {
            if (!(e instanceof TusError)) throw e;
            // Cut or busy: keep the slot and the remembered upload so the next try resumes it (only when there is a key to find it by).
            if ((e.kind === "network" || e.kind === "server" || e.kind === "aborted") && mem) throw Object.assign(new ApiError("network", 0), { keepSlot: true });
            if (e.kind === "aborted") throw new ApiError("network", 0);
            // The path was refused (no policy, bad token): use the plain signed upload for the same slot, or a new slot if the old one was carried over.
            if (carried) { await cancel(slot.id); slot = await fresh(); carried = false; } else forget();
          }
        }
      }
      if (!done) {
        const body = new FormData();
        body.append("cacheControl", "3600");
        body.append("", new Blob([v.file], { type: v.mime }));
        let res: Response;
        try { res = await doFetch(slot.upload.signed_url, { method: "PUT", body, signal: opts.signal }); } catch { throw new ApiError("network", 0); }
        if (!res.ok) throw new ApiError("internal_error", res.status);
        opts.onProgress?.(v.file.size, v.file.size);
      }
    }
    await api<unknown>(`${base}/${encodeURIComponent(slot.id)}/complete`, { method: "POST" });
    forget();
  } catch (e) {
    if (!(e as { keepSlot?: boolean }).keepSlot) await cancel(slot.id);
    throw e;
  }
  const img = await poster(v.file, v.seconds).catch(() => null);
  if (img) {
    const form = new FormData();
    form.append("file", img, "poster.jpg");
    await api<unknown>(`${base}/${encodeURIComponent(slot.id)}/poster`, { form }).catch(() => undefined);
  }
}

/** Turns what `uploadVideo` threw into what the media queue needs: try again later, or refused for good (with the reason). */
export function classifyVideoError(e: unknown): { kind: "retry" } | { kind: "refused"; reason: string } {
  if (!(e instanceof ApiError)) return { kind: "retry" };
  if (e.code === "unavailable") return { kind: "refused", reason: "off" };      // video not set up on the server: trying again will not help
  if (e.isNetwork || e.status >= 500 || e.status === 401 || e.status === 408) return { kind: "retry" };
  if (e.status === 429) return e.fieldErrors.video === "daily_limit" ? { kind: "refused", reason: "daily_limit" } : { kind: "retry" };
  if ((e.status === 404 && e.code === "feature_disabled") || e.code === "unavailable") return { kind: "refused", reason: "off" };
  return { kind: "refused", reason: Object.keys(e.fieldErrors)[0] ?? e.code };
}
