import { flushNow, flushWaitingVideos, readQueue } from "./queue-store";

/** Sends the reports saved on the phone and says which went. Loaded after the page by QueueSync, to keep it out of the first load. */
export async function sendWaiting(sent: (ref: string) => void) {
  // Videos kept on the phone (NT-V2) go quietly: the page that lists them (my reports) shows any that were refused.
  if (!readQueue().some((q) => q.state === "queued")) { await flushWaitingVideos(); return; }
  for (const s of (await flushNow()).sent) sent(s.ref);
}
