import { api, ApiError } from "@/lib/api-client";

/**
 * Video evidence on the phone side (WP 17a). The limits below must equal the server's (`src/lib/video.ts`; a unit test compares them). The
 * server checks again after the upload: size, the real container type read from the first bytes, and a malware hook that fails closed.
 * Nothing is transcoded: the original is stored exactly as sent, so there is no clip trimming here.
 */
export const MAX_VIDEO_BYTES = 20_000_000;
export const MAX_VIDEO_SECONDS = 180;
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

export type VideoProblem = "type" | "size" | "long" | "unreadable";

/** Container type from the first bytes (the declared type follows the file name and can lie). Same rule as the server. */
export function sniffVideo(head: Uint8Array): "video/mp4" | "video/webm" | "video/quicktime" | null {
  if (head.length >= 12 && head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) {
    return String.fromCharCode(head[8], head[9], head[10], head[11]) === "qt  " ? "video/quicktime" : "video/mp4";
  }
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return "video/webm";
  return null;
}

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
  const mime = sniffVideo(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
  if (!mime) return { problem: "type" };
  let seconds: number;
  try { seconds = await readDuration(file); } catch { return { problem: "unreadable" }; }
  if (seconds > MAX_VIDEO_SECONDS) return { problem: "long" };
  return { video: { file, mime, seconds: Math.max(1, Math.round(seconds)) } };
}

interface Slot { id: string; upload: { signed_url: string } }

/**
 * Sends one video to the reporter's own issue: asks for an upload slot, puts the file straight to storage (request bodies on the server are too
 * small for video), then asks the server to check the stored file. The video stays private and waits for office review, like photos.
 * Throws on any failure; the report itself is already sent by then.
 */
export async function uploadVideo(ref: string, v: CheckedVideo, caption = "", doFetch: typeof fetch = fetch): Promise<void> {
  const slot = (await api<Slot>(`/issues/${encodeURIComponent(ref)}/video`, { body: { mime_type: v.mime, bytes: v.file.size, duration_seconds: v.seconds, ...(caption.trim() ? { caption: caption.trim().slice(0, 200) } : {}) } })).data;
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", v.file);
  let res: Response;
  try { res = await doFetch(slot.upload.signed_url, { method: "PUT", body }); } catch { throw new ApiError("network", 0); }
  if (!res.ok) throw new ApiError("internal_error", res.status);
  await api<unknown>(`/issues/${encodeURIComponent(ref)}/video/${encodeURIComponent(slot.id)}/complete`, { method: "POST" });
}
