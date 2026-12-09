import { MAX_VIDEO_BYTES } from "@/lib/video-client";
import {
  baseType, blobBytes, chooseRecordType, estimateRecordBytes, fixWebmDuration, RECORD_FPS, RECORD_VIDEO_BPS, RECORD_AUDIO_BPS, RECORD_HEIGHT, type RecordedVideo, type RecorderLike,
} from "@/lib/video-record";

/**
 * "Make it smaller" (NT-V2): plays the chosen video into a canvas at 480p and records that canvas again at about 600 kbit/s, on the phone, in real time (a 60 second
 * video takes about 60 seconds). A smaller copy is sent and the original stays on the phone. This is the path every browser with `MediaRecorder` can take;
 * the faster one with WebCodecs is NT-V3 and is not here. NOT timed on a low-end phone (docs/video.md, spike 3): the figures there are empty until someone measures.
 */
/** Offered above this size, or when the file is over the upload cap. */
export const SHRINK_OFFER_BYTES = 15_000_000;
export const needsShrink = (bytes: number) => bytes > SHRINK_OFFER_BYTES || bytes > MAX_VIDEO_BYTES;

export interface ShrinkPlan { width: number; height: number; fps: number; videoBps: number; estimateBytes: number }
/** The picture size and bit rate for a source of the given size: the short side becomes 480 (never larger than the source), both sides even. */
export function shrinkPlan(srcWidth: number, srcHeight: number, seconds: number, withAudio: boolean): ShrinkPlan {
  const w = srcWidth > 0 ? srcWidth : 854, h = srcHeight > 0 ? srcHeight : 480;
  const short = Math.min(w, h), scale = short > RECORD_HEIGHT ? RECORD_HEIGHT / short : 1;
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(w), height: even(h), fps: RECORD_FPS, videoBps: RECORD_VIDEO_BPS, estimateBytes: estimateRecordBytes(seconds, withAudio) };
}

export type ShrinkFailure = "unsupported" | "unreadable" | "stalled" | "cancelled" | "failed";
const fail = (failure: ShrinkFailure, message = failure) => Object.assign(new Error(message), { failure });

export interface VideoLike {
  src: string; muted: boolean; playsInline: boolean; preload: string; currentTime: number; duration: number; videoWidth: number; videoHeight: number;
  onloadedmetadata: (() => void) | null; onended: (() => void) | null; onerror: (() => void) | null;
  play(): Promise<void>; pause(): void; removeAttribute(name: string): void; captureStream?(): MediaStream;
}
export interface CanvasLike { width: number; height: number; getContext(id: "2d"): { drawImage(v: unknown, x: number, y: number, w: number, h: number): void } | null; captureStream(fps: number): MediaStream }
export interface ShrinkDeps {
  createVideo(): VideoLike; createCanvas(): CanvasLike; createRecorder(stream: MediaStream, type: string | null, bps: { video: number; audio: number }): RecorderLike;
  isTypeSupported(t: string): boolean; objectUrl(b: Blob): string; revoke(url: string): void;
  setTimer(fn: () => void, ms: number): unknown; clearTimer(id: unknown): void; now(): number;
}
export function browserShrinkDeps(): ShrinkDeps | null {
  if (typeof document === "undefined" || typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined" || !("captureStream" in HTMLCanvasElement.prototype)) return null;
  return {
    createVideo: () => document.createElement("video") as unknown as VideoLike, createCanvas: () => document.createElement("canvas") as unknown as CanvasLike,
    createRecorder: (stream, type, bps) => new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: bps.video, audioBitsPerSecond: bps.audio }) as unknown as RecorderLike,
    isTypeSupported: (t) => MediaRecorder.isTypeSupported(t), objectUrl: (b) => URL.createObjectURL(b), revoke: (u) => URL.revokeObjectURL(u),
    setTimer: (fn, ms) => setInterval(fn, ms), clearTimer: (id) => clearInterval(id as ReturnType<typeof setInterval>), now: () => Date.now(),
  };
}

export interface ShrinkOptions { withAudio?: boolean; onProgress?: (fraction: number) => void; signal?: AbortSignal; deps?: ShrinkDeps | null; stallMs?: number }

/** Re-records `file` at the plan above. Resolves with the smaller clip; rejects with `failure` set (unsupported, unreadable, stalled, cancelled, failed). */
export async function shrinkVideo(file: Blob, o: ShrinkOptions = {}): Promise<RecordedVideo> {
  const deps = o.deps === undefined ? browserShrinkDeps() : o.deps;
  if (!deps) throw fail("unsupported");
  const withAudio = !!o.withAudio;
  const type = chooseRecordType((t) => deps.isTypeSupported(t), withAudio);
  if (!type) throw fail("unsupported");
  if (o.signal?.aborted) throw fail("cancelled");

  const url = deps.objectUrl(file);
  const video = deps.createVideo();
  video.muted = !withAudio; video.playsInline = true; video.preload = "auto";
  const cleanup = (timers: unknown[]) => { timers.forEach((t) => deps.clearTimer(t)); video.onended = null; video.onerror = null; video.onloadedmetadata = null; try { video.pause(); } catch { /* ignore */ } video.removeAttribute("src"); deps.revoke(url); };

  try {
    await new Promise<void>((resolve, reject) => { video.onloadedmetadata = () => resolve(); video.onerror = () => reject(fail("unreadable")); video.src = url; });
    const seconds = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    if (!seconds) throw fail("unreadable");
    const plan = shrinkPlan(video.videoWidth, video.videoHeight, seconds, withAudio);
    const canvas = deps.createCanvas();
    canvas.width = plan.width; canvas.height = plan.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw fail("unsupported");
    const stream = canvas.captureStream(plan.fps);
    if (withAudio && video.captureStream) { for (const t of video.captureStream().getAudioTracks()) stream.addTrack(t); }

    const rec = deps.createRecorder(stream, type, { video: plan.videoBps, audio: RECORD_AUDIO_BPS });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    const finished = new Promise<void>((resolve, reject) => { rec.onstop = () => resolve(); rec.onerror = () => reject(fail("failed")); });

    let lastTime = -1, lastMove = deps.now(), cancelled = false, stalled = false;
    const stall = o.stallMs ?? 15_000;
    const stopAll = () => { if (rec.state !== "inactive") { try { rec.stop(); } catch { /* ignore */ } } };
    const draw = deps.setTimer(() => {
      ctx.drawImage(video, 0, 0, plan.width, plan.height);
      const t = video.currentTime;
      if (t !== lastTime) { lastTime = t; lastMove = deps.now(); o.onProgress?.(Math.min(1, t / seconds)); }
      else if (deps.now() - lastMove > stall) { stalled = true; stopAll(); }
    }, Math.round(1000 / plan.fps));
    const onAbort = () => { cancelled = true; stopAll(); };
    o.signal?.addEventListener("abort", onAbort, { once: true });
    const ended = new Promise<void>((resolve) => { video.onended = () => resolve(); });

    rec.start(1000);
    try { await video.play(); } catch { stopAll(); cleanup([draw]); throw fail("failed"); }
    await Promise.race([ended, finished]);
    stopAll();
    await finished;
    o.signal?.removeEventListener("abort", onAbort);
    cleanup([draw]);
    if (cancelled) throw fail("cancelled");
    if (stalled) throw fail("stalled");
    if (chunks.length === 0) throw fail("failed");
    o.onProgress?.(1);
    const mime = baseType(rec.mimeType || chunks[0].type || type);
    let blob = new Blob(chunks, { type: mime });
    if (mime === "video/webm") { try { blob = new Blob([fixWebmDuration(await blobBytes(blob), Math.round(seconds * 1000)) as unknown as BlobPart], { type: mime }); } catch { /* keep the original */ } }
    return { blob, mime, seconds: Math.max(1, Math.round(seconds)), withAudio };
  } catch (e) {
    cleanup([]);
    throw e;
  }
}
