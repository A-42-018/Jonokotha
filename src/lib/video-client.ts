import { api, ApiError } from "@/lib/api-client";
import { demoOnBrowser } from "@/lib/demo-mode";
import { sniffVideoMime, type VideoMime } from "@/lib/video-sniff";

/**
 * Video evidence on the phone side (WP 17a). The limits below must equal the server's (`src/lib/video.ts`; a unit test compares them). The
 * server checks again after the upload: size, the real container type read from the first bytes, and a malware hook that fails closed.
 * Nothing is transcoded: the original is stored exactly as sent, so there is no clip trimming here.
 */
export const MAX_VIDEO_BYTES = 20_000_000;
export const MAX_VIDEO_SECONDS = 180;
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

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

interface Slot { id: string; upload: { signed_url: string } }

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
 * Throws on any failure; the report itself is already sent by then.
 */
export async function uploadVideo(ref: string, v: CheckedVideo, caption = "", doFetch: typeof fetch = fetch, poster: (f: Blob, s: number) => Promise<Blob | null> = makePoster): Promise<void> {
  const base = `/issues/${encodeURIComponent(ref)}/video`;
  const slot = (await api<Slot>(base, { body: { mime_type: v.mime, bytes: v.file.size, duration_seconds: v.seconds, ...(caption.trim() ? { caption: caption.trim().slice(0, 200) } : {}) } })).data;
  try {
    // Demo mode never touches storage: the simulated slot has no real address.
    if (!demoOnBrowser()) {
      const body = new FormData();
      body.append("cacheControl", "3600");
      body.append("", new Blob([v.file], { type: v.mime }));
      let res: Response;
      try { res = await doFetch(slot.upload.signed_url, { method: "PUT", body }); } catch { throw new ApiError("network", 0); }
      if (!res.ok) throw new ApiError("internal_error", res.status);
    }
    await api<unknown>(`${base}/${encodeURIComponent(slot.id)}/complete`, { method: "POST" });
  } catch (e) {
    await api<unknown>(`${base}/${encodeURIComponent(slot.id)}`, { method: "DELETE" }).catch(() => undefined);
    throw e;
  }
  const img = await poster(v.file, v.seconds).catch(() => null);
  if (img) {
    const form = new FormData();
    form.append("file", img, "poster.jpg");
    await api<unknown>(`${base}/${encodeURIComponent(slot.id)}/poster`, { form }).catch(() => undefined);
  }
}
