/**
 * A small TUS 1.0 client (https://tus.io/protocols/resumable-upload) for sending one video in chunks over a poor connection: create the upload, send the file in
 * chunks, ask the server how much it has after a cut, wait and try again, stop on request, and report progress. No dependency, and no code of the page is loaded
 * until a person actually sends a video. It is written against the protocol and tested against a fake server in tests/unit/tus-lite.test.ts; it has NOT been run
 * against hosted Supabase Storage on a phone (docs/video.md, spike 1), which is why the server flag `video_resumable` starts off.
 */
export type TusFailure = "aborted" | "network" | "server" | "rejected";
export class TusError extends Error {
  constructor(readonly kind: TusFailure, readonly status = 0) { super(kind); this.name = "TusError"; }
}

export interface TusStore { get(key: string): string | null; set(key: string, value: string): void; del(key: string): void }

export interface TusOptions {
  /** The creation endpoint (for Supabase: `<project>/storage/v1/upload/resumable`). */
  endpoint: string;
  headers?: Record<string, string>;
  /** Sent as `Upload-Metadata` (base64 values). For Supabase: bucketName, objectName, contentType, cacheControl. */
  metadata?: Record<string, string>;
  /** Bytes per chunk. Supabase Storage wants 6 MiB. */
  chunkSize?: number;
  /** Waits (ms) before each new try of one step. After the last one the upload fails with `network` or `server`. */
  retryDelays?: number[];
  onProgress?: (sent: number, total: number) => void;
  signal?: AbortSignal;
  fetch?: typeof fetch;
  /** Remembers the upload address under `key`, so a later call (after a reload) carries on instead of starting again. */
  store?: TusStore;
  key?: string;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

export const TUS_CHUNK = 6 * 1024 * 1024;
export const TUS_DELAYS = [0, 1000, 3000, 5000, 10_000, 20_000];
const TUS_VERSION = "1.0.0";

const b64 = (v: string) => { let s = ""; for (const b of new TextEncoder().encode(v)) s += String.fromCharCode(b); return btoa(s); };
/** `Upload-Metadata` value: `key base64(value)` pairs separated by commas. */
export const tusMetadata = (m: Record<string, string>) => Object.entries(m).map(([k, v]) => `${k} ${b64(v)}`).join(",");

const defaultSleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) { reject(new TusError("aborted")); return; }
  const t = setTimeout(() => { signal?.removeEventListener("abort", onAbort); resolve(); }, ms);
  const onAbort = () => { clearTimeout(t); reject(new TusError("aborted")); };
  signal?.addEventListener("abort", onAbort, { once: true });
});

/** Sends `blob` and resolves with the address of the finished upload. Throws `TusError`. */
export async function tusUpload(blob: Blob, o: TusOptions): Promise<{ url: string; resumed: boolean }> {
  const f = o.fetch ?? fetch;
  const chunk = o.chunkSize ?? TUS_CHUNK;
  const delays = o.retryDelays ?? TUS_DELAYS;
  const sleep = o.sleep ?? defaultSleep;
  const total = blob.size;
  const base = { "Tus-Resumable": TUS_VERSION, ...o.headers };
  const check = () => { if (o.signal?.aborted) throw new TusError("aborted"); };

  /** One request. Turns the outcome into a TusError so the caller decides whether to try again. */
  async function call(url: string, init: RequestInit): Promise<Response> {
    check();
    let res: Response;
    try { res = await f(url, { ...init, signal: o.signal }); } catch (e) {
      if (o.signal?.aborted || (e instanceof DOMException && e.name === "AbortError")) throw new TusError("aborted");
      throw new TusError("network");
    }
    return res;
  }
  const fail = (res: Response): never => {
    // Busy, timed out or a server fault: worth another try. 409 (offset mismatch) is handled by the caller. Everything else is a refusal.
    if (res.status >= 500 || res.status === 429 || res.status === 408) throw new TusError("server", res.status);
    throw new TusError("rejected", res.status);
  };
  /** Runs `step`; after a network or server failure waits and runs `recover` (ask the server where it is) then `step` again. */
  async function retrying<T>(step: () => Promise<T>, recover?: () => Promise<void>): Promise<T> {
    for (let i = 0; ; i++) {
      try { return await step(); } catch (e) {
        if (!(e instanceof TusError) || (e.kind !== "network" && e.kind !== "server") || i >= delays.length) throw e;
        await sleep(delays[i], o.signal);
        if (recover) { try { await recover(); } catch (r) { if (!(r instanceof TusError) || r.kind === "aborted" || r.kind === "rejected") throw r; } }
      }
    }
  }

  async function create(): Promise<string> {
    const res = await call(o.endpoint, { method: "POST", headers: { ...base, "Upload-Length": String(total), ...(o.metadata ? { "Upload-Metadata": tusMetadata(o.metadata) } : {}) } });
    if (res.status !== 201) return fail(res);
    const loc = res.headers.get("Location");
    if (!loc) throw new TusError("server", 201);
    return new URL(loc, o.endpoint).toString();
  }
  /** The bytes the server already has, or `null` when it no longer knows this upload. */
  async function offsetOf(url: string): Promise<number | null> {
    const res = await call(url, { method: "HEAD", headers: base });
    if (res.status === 404 || res.status === 410 || res.status === 403) return null;
    if (!res.ok) return fail(res);
    const n = Number(res.headers.get("Upload-Offset"));
    if (!Number.isInteger(n) || n < 0 || n > total) throw new TusError("server", res.status);
    return n;
  }

  let url: string | null = o.key && o.store ? o.store.get(o.key) : null;
  let offset = 0;
  let resumed = false;
  if (url) {
    const known = await retrying(() => offsetOf(url!));
    if (known === null) { o.store?.del(o.key!); url = null; } else { offset = known; resumed = known > 0; }
  }
  if (!url) {
    url = await retrying(create);
    if (o.key && o.store) o.store.set(o.key, url);
  }
  const at = url;
  o.onProgress?.(offset, total);

  async function sync(): Promise<void> {
    const n = await offsetOf(at);
    if (n === null) throw new TusError("rejected", 404);
    offset = n;
  }
  while (offset < total) {
    const from = offset;
    await retrying(async () => {
      const part = blob.slice(offset, Math.min(offset + chunk, total));
      const res = await call(at, { method: "PATCH", headers: { ...base, "Content-Type": "application/offset+octet-stream", "Upload-Offset": String(offset) }, body: part });
      if (res.status === 409) { await sync(); return; }                       // the server is somewhere else than we thought: carry on from where it is
      if (res.status !== 204 && res.status !== 200) return fail(res);
      const n = Number(res.headers.get("Upload-Offset"));
      if (!Number.isInteger(n) || n < offset || n > total) throw new TusError("server", res.status);
      offset = n;
    }, sync);
    if (offset === from && offset < total) throw new TusError("server", 0);     // no progress at all: stop rather than loop
    o.onProgress?.(offset, total);
  }
  if (o.key && o.store) o.store.del(o.key);
  return { url: at, resumed };
}
