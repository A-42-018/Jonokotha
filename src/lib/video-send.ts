import {
  attachRef, drainVideos, idbStore, newVideoId, requeueVideo, saveVideo, type DrainOutcome, type MediaStore, type QueuedVideo, type SaveResult, type VideoSendResult,
} from "@/lib/media-queue";
import { classifyVideoError, localTusStore, uploadVideo, type CheckedVideo, type ResumableEnv } from "@/lib/video-client";
import type { VideoMime } from "@/lib/video-sniff";

/**
 * The glue between the screens and the pieces: send a video now, and when that does not work keep it on the phone and send it later (NT-V2). The pieces are tested on
 * their own (tus-lite, media-queue, video-client); this file only decides the order. Loaded with `import()` after the page is up, so it stays out of the first-load
 * JavaScript. NOT tried on a real phone or against hosted storage: docs/video.md.
 */
const WAITING_FLAG = "jonokotha:media-waiting";

/** A cheap check, before anything is loaded, whether any video may be waiting on this phone (the flag is set when a video is saved and cleared when none is left). */
export function mayHaveWaitingVideos(): boolean {
  try { return localStorage.getItem(WAITING_FLAG) === "1"; } catch { return false; }
}
function setWaitingFlag(on: boolean) { try { if (on) localStorage.setItem(WAITING_FLAG, "1"); else localStorage.removeItem(WAITING_FLAG); } catch { /* blocked */ } }
async function refreshFlag(store: MediaStore | null) { try { setWaitingFlag(!!store && (await store.all()).length > 0); } catch { /* keep as it was */ } }

/** The person's session token and the project's public key, for the resumable path. Both are read lazily, only when the server named a resumable address. */
export function browserResumable(): ResumableEnv {
  return {
    accessToken: async () => { const { supabaseBrowser } = await import("@/lib/supabase/client"); return (await supabaseBrowser().auth.getSession()).data.session?.access_token ?? null; },
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    store: localTusStore(),
  };
}

/** Videos being uploaded by this page right now, by id. A second sender gets the first one's answer instead of starting the same upload again. */
const uploading = new Map<string, Promise<void>>();
function uploadOnce(id: string, start: () => Promise<unknown>): Promise<void> {
  let p = uploading.get(id);
  if (!p) { p = start().then(() => undefined).finally(() => uploading.delete(id)); uploading.set(id, p); }
  return p;
}

export interface SendEnv { store: MediaStore | null; resumable?: ResumableEnv; fetch?: typeof fetch; poster?: Parameters<typeof uploadVideo>[4]; retryDelays?: number[] }
export const browserEnv = (): SendEnv => ({ store: idbStore(), resumable: browserResumable() });

export type VideoOutcome =
  | { kind: "sent" }
  /** Did not go; kept on the phone and will be tried again. */
  | { kind: "queued" }
  /** Did not go and could not be kept (no room, or the browser has no storage). */
  | { kind: "not_saved"; why: Exclude<SaveResult, "saved"> }
  | { kind: "refused"; reason: string };

const asChecked = (v: QueuedVideo): CheckedVideo => ({ file: new File([v.blob], `video.${v.mime === "video/webm" ? "webm" : v.mime === "video/quicktime" ? "mov" : v.mime === "video/3gpp" ? "3gp" : "mp4"}`, { type: v.mime }), mime: v.mime as VideoMime, seconds: v.seconds });

/**
 * Sends a video to an issue that exists. `id` is a stable key (the report's queue id, or a fresh one): the same id resumes an unfinished upload. A failure that may
 * pass (no signal, busy server) keeps the video on the phone under that id with the issue reference, and says so; a refusal for good is reported and nothing is kept.
 */
export async function sendVideoNow(ref: string, video: CheckedVideo, id: string, env: SendEnv, o: { caption?: string; keepFirst?: boolean; onProgress?: (sent: number, total: number) => void; signal?: AbortSignal } = {}): Promise<VideoOutcome> {
  // `keepFirst`: put the file on the phone before sending, so a closed page or a cut connection can carry on later. Best effort: with no room it just sends.
  if (o.keepFirst) { if ((await saveVideo(env.store, { id, ref, blob: video.file, mime: video.mime, seconds: video.seconds, caption: o.caption ?? "" })) === "saved") setWaitingFlag(true); }
  try {
    await uploadOnce(id, () => uploadVideo(ref, video, o.caption ?? "", env.fetch ?? fetch, env.poster, { key: id, resumable: env.resumable, retryDelays: env.retryDelays, onProgress: o.onProgress, signal: o.signal }));
    await env.store?.del(id).catch(() => undefined);
    await refreshFlag(env.store);
    return { kind: "sent" };
  } catch (e) {
    const c = classifyVideoError(e);
    if (c.kind === "refused") { await env.store?.del(id).catch(() => undefined); await refreshFlag(env.store); return { kind: "refused", reason: c.reason }; }   // the copy saved first must not stay: it would be sent again and refused again
    const saved = await saveVideo(env.store, { id, ref, blob: video.file, mime: video.mime, seconds: video.seconds, caption: o.caption ?? "" });
    if (saved !== "saved") return { kind: "not_saved", why: saved };
    setWaitingFlag(true);
    return { kind: "queued" };
  }
}

/** A report is being saved offline with a video: keep the file under the report's queue id until the report has been sent. */
export async function holdVideoForReport(queueId: string, video: CheckedVideo, env: SendEnv): Promise<SaveResult> {
  const r = await saveVideo(env.store, { id: queueId, ref: null, blob: video.file, mime: video.mime, seconds: video.seconds, caption: "" });
  if (r === "saved") setWaitingFlag(true);
  return r;
}

type FlushOptions = { only?: string; manual?: boolean; onProgress?: (id: string, sent: number, total: number) => void };
/** The runs of `flushVideos`, one after another: coming back online can ask for several at once, and each must see what the one before it already sent. */
let line: Promise<unknown> = Promise.resolve();

/** Sends what is waiting (only videos whose report has a reference). Returns what happened, for the toast. */
export function flushVideos(env: SendEnv, o: FlushOptions = {}): Promise<DrainOutcome> {
  const next = line.then(() => drainNow(env, o));
  line = next.catch(() => undefined);
  return next;
}

async function drainNow(env: SendEnv, o: FlushOptions): Promise<DrainOutcome> {
  const send = async (v: QueuedVideo): Promise<VideoSendResult> => {
    try {
      await uploadOnce(v.id, () => uploadVideo(v.ref!, asChecked(v), v.caption, env.fetch ?? fetch, env.poster, { key: v.id, resumable: env.resumable, retryDelays: env.retryDelays, onProgress: (a, b) => o.onProgress?.(v.id, a, b) }));
      return { kind: "sent" };
    } catch (e) { return classifyVideoError(e); }
  };
  const out = await drainVideos(env.store, send, o);
  await refreshFlag(env.store);
  return out;
}

/** Reports that were queued with a video have just been sent: link each video to its new reference, then send them. */
export async function afterReportsSent(sent: { id: string; ref: string }[], env: SendEnv): Promise<DrainOutcome> {
  for (const s of sent) await attachRef(env.store, s.id, s.ref);
  return flushVideos(env);
}

export async function listWaitingVideos(env: SendEnv): Promise<QueuedVideo[]> {
  try { return (await env.store?.all()) ?? []; } catch { return []; }
}
/** Drops a video (the person's choice, or its report was discarded). */
export async function discardVideo(id: string, env: SendEnv): Promise<void> {
  await env.store?.del(id).catch(() => undefined);
  try { env.resumable?.store?.del(`slot:${id}`); env.resumable?.store?.del(`tus:${id}`); } catch { /* ignore */ }
  await refreshFlag(env.store);
}
export async function retryVideo(id: string, env: SendEnv): Promise<void> { await requeueVideo(env.store, id); }
export const newVideoKey = newVideoId;
