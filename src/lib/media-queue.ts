/**
 * Videos waiting on this phone (NT-V2). A video is too big for `localStorage`, where the report queue lives, so the file is kept in IndexedDB and the report queue
 * only holds the report. Two cases use it:
 *   1. a report is saved offline together with a video: the video is stored under the report's queue id (`ref` is empty) and goes after the report has been sent;
 *   2. a video upload that did not finish (no signal, the page was closed): the video is kept with the `ref` it belongs to and is sent again when the phone is online.
 * Nothing leaves the phone from here by itself, and a video is removed as soon as it has been sent or the person discards it. The storage is passed in (`MediaStore`), so
 * the logic is unit-tested with a memory store; `idbStore()` is the real one. NOT tried in a real browser with a full disk (docs/video.md, spike 3).
 */
export interface QueuedVideo {
  /** The report's queue id before the report is sent, or a fresh id for a video added to an existing issue. */
  id: string;
  /** The issue reference the video belongs to. `null` until the report that carries it has been sent. */
  ref: string | null;
  blob: Blob;
  mime: string;
  seconds: number;
  caption: string;
  createdAt: string;
  /** How many times a send was tried and failed for a reason that may pass (no signal, busy server). */
  attempts: number;
  /** `waiting`: will be tried; `rejected`: the server refused it for good (too big, wrong type, daily limit); the person decides what to do. */
  state: "waiting" | "rejected";
  /** Why it was refused: the field name the server gave. */
  reason?: string;
}

export interface MediaStore {
  put(v: QueuedVideo): Promise<void>;
  get(id: string): Promise<QueuedVideo | null>;
  del(id: string): Promise<void>;
  all(): Promise<QueuedVideo[]>;
}

export const MEDIA_DB = "jonokotha-media";
const STORE = "videos";

export function memoryStore(): MediaStore & { map: Map<string, QueuedVideo> } {
  const map = new Map<string, QueuedVideo>();
  return {
    map,
    async put(v) { map.set(v.id, v); },
    async get(id) { return map.get(id) ?? null; },
    async del(id) { map.delete(id); },
    async all() { return [...map.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)); },
  };
}

/** IndexedDB, or null when the browser has none or blocks it (private mode on some phones): the caller then keeps the video only in memory and says so. */
export function idbStore(factory: IDBFactory | undefined = typeof indexedDB === "undefined" ? undefined : indexedDB): MediaStore | null {
  if (!factory) return null;
  let opened: Promise<IDBDatabase> | null = null;
  const open = () => (opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = factory.open(MEDIA_DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: "id" }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { opened = null; reject(req.error); };
    req.onblocked = () => { opened = null; reject(new Error("blocked")); };
  }));
  const run = <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => open().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error ?? new Error("aborted"));
  }));
  return {
    put: (v) => run("readwrite", (s) => s.put(v)).then(() => undefined),
    get: (id) => run<QueuedVideo | undefined>("readonly", (s) => s.get(id)).then((v) => v ?? null),
    del: (id) => run("readwrite", (s) => s.delete(id)).then(() => undefined),
    all: () => run<QueuedVideo[]>("readonly", (s) => s.getAll()).then((l) => l.sort((a, b) => a.createdAt.localeCompare(b.createdAt))),
  };
}

/** Whether the phone has room for the file, with some slack. When the browser cannot say, the answer is yes (the write then fails visibly instead). */
export async function hasRoom(bytes: number, estimate: (() => Promise<{ quota?: number; usage?: number }>) | undefined = typeof navigator !== "undefined" ? navigator.storage?.estimate?.bind(navigator.storage) : undefined): Promise<boolean> {
  if (!estimate) return true;
  try { const e = await estimate(); if (!e.quota) return true; return e.quota - (e.usage ?? 0) > bytes * 1.2 + 5_000_000; } catch { return true; }
}

export const newVideoId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

export type SaveResult = "saved" | "no_room" | "no_storage";
/** Keeps a video for later. Never throws: `no_room` when the phone is full, `no_storage` when the browser has no place to keep it. */
export async function saveVideo(store: MediaStore | null, v: Omit<QueuedVideo, "attempts" | "state" | "createdAt"> & { createdAt?: string }, room: (bytes: number) => Promise<boolean> = hasRoom): Promise<SaveResult> {
  if (!store) return "no_storage";
  if (!(await room(v.blob.size))) return "no_room";
  try { await store.put({ ...v, createdAt: v.createdAt ?? new Date().toISOString(), attempts: 0, state: "waiting" }); return "saved"; } catch { return "no_room"; }
}

/** The report carrying video `id` has been sent and got this reference: from now on the video can be uploaded. */
export async function attachRef(store: MediaStore | null, id: string, ref: string): Promise<boolean> {
  if (!store) return false;
  try { const v = await store.get(id); if (!v) return false; await store.put({ ...v, ref }); return true; } catch { return false; }
}

/** What the upload function reports: sent, failed for a reason that may pass, or refused for good (with the server's field name). */
export type VideoSendResult = { kind: "sent" } | { kind: "retry" } | { kind: "refused"; reason: string };
export interface DrainOutcome { sent: string[]; refused: { id: string; reason: string }[]; stoppedAt: string | null }

/** After this many failed tries a video stops being tried by itself; the person can still send it by hand. */
export const MAX_AUTO_ATTEMPTS = 8;

/**
 * Sends every waiting video whose report has a reference, oldest first, one at a time. Stops at the first video that needs a retry (no signal, busy server): the
 * ones after it would most likely fail too. A refused video is marked and left for the person. Never throws.
 */
export async function drainVideos(store: MediaStore | null, send: (v: QueuedVideo) => Promise<VideoSendResult>, o: { only?: string; manual?: boolean } = {}): Promise<DrainOutcome> {
  const out: DrainOutcome = { sent: [], refused: [], stoppedAt: null };
  if (!store) return out;
  let list: QueuedVideo[];
  try { list = await store.all(); } catch { return out; }
  for (const v of list) {
    if (o.only && v.id !== o.only) continue;
    if (!v.ref || v.state !== "waiting") continue;
    if (!o.manual && v.attempts >= MAX_AUTO_ATTEMPTS) continue;
    let r: VideoSendResult;
    try { r = await send(v); } catch { r = { kind: "retry" }; }
    if (r.kind === "sent") { await store.del(v.id).catch(() => undefined); out.sent.push(v.id); }
    else if (r.kind === "refused") { await store.put({ ...v, state: "rejected", reason: r.reason }).catch(() => undefined); out.refused.push({ id: v.id, reason: r.reason }); }
    else { await store.put({ ...v, attempts: v.attempts + 1 }).catch(() => undefined); out.stoppedAt = v.id; break; }
  }
  return out;
}

/** Puts a refused video back in line (for example after the person made room or the next day). */
export async function requeueVideo(store: MediaStore | null, id: string): Promise<void> {
  if (!store) return;
  const v = await store.get(id).catch(() => null);
  if (v) await store.put({ ...v, state: "waiting", attempts: 0, reason: undefined }).catch(() => undefined);
}
