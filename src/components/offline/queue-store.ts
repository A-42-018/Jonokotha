"use client";
import { flushQueue, QUEUE_KEY, sendReport, type FlushOutcome, type QueuedReport } from "@/lib/offline-queue";

// Same storage and change event as useLocalValue, so components using that hook update when this writes.
const EVENT = "jk-local-change";
let running: Promise<FlushOutcome> | null = null;
/** Set by lib/video-send.ts while a video is kept on this phone. Read here as a plain string so the video code is not loaded for people who never used it. */
const VIDEO_FLAG = "jonokotha:media-waiting";
const videosMayWait = () => { try { return localStorage.getItem(VIDEO_FLAG) === "1"; } catch { return false; } };

/** Drops the video kept for a queued report that the person discarded (NT-V2). */
export async function dropWaitingVideo(id: string): Promise<void> {
  if (!videosMayWait()) return;
  try { const m = await import("@/lib/video-send"); await m.discardVideo(id, m.browserEnv()); } catch { /* nothing to drop */ }
}

/** Sends the videos kept on this phone whose report is already sent (NT-V2). Never throws; the answer is how many went. */
export async function flushWaitingVideos(only?: string): Promise<number> {
  if (!videosMayWait()) return 0;
  try { const m = await import("@/lib/video-send"); return (await m.flushVideos(m.browserEnv(), only ? { only, manual: true } : {})).sent.length; } catch { return 0; }
}

export function readQueue(): QueuedReport[] {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]") as QueuedReport[]; } catch { return []; }
}
export function writeQueue(list: QueuedReport[]) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(list)); } catch { /* storage full or blocked */ }
  window.dispatchEvent(new Event(EVENT));
}

/** Sends everything that is waiting. One run at a time, so two tabs or components never send the same report twice. */
export function flushNow(only?: string): Promise<FlushOutcome> {
  if (running) return running;
  const all = readQueue();
  const list = only ? all.filter((q) => q.id === only) : all;
  const rest = only ? all.filter((q) => q.id !== only) : [];
  running = (async () => {
    // A manual "send now" retries a report that was waiting for sign-in.
    const out = await flushQueue(list.map((q) => (q.state === "needs-signin" ? { ...q, state: "queued" as const } : q)), (q) => sendReport(q));
    const merged = only ? [...rest, ...out.list] : out.list;
    writeQueue(merged);
    // A video saved with a report goes once the report has its reference (NT-V2).
    if (videosMayWait()) { try { const m = await import("@/lib/video-send"); await m.afterReportsSent(out.sent, m.browserEnv()); } catch { /* the video stays kept and is tried again */ } }
    return out;
  })().finally(() => { running = null; });
  return running;
}
