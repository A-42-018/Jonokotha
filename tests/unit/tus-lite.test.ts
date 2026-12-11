import { describe, expect, test } from "vitest";
import { TusError, tusMetadata, tusUpload, type TusStore } from "@/lib/tus-lite";

const MB = 1024 * 1024;
const blob = (n: number) => new Blob([new Uint8Array(n)]);
const ENDPOINT = "https://files.example.test/storage/v1/upload/resumable";

/** A fake TUS server. `script` decides what happens to the next request of a method: "ok", "net" (the server did the work, the answer is lost), "drop" (nothing happened, no answer), "ahead" (409: the server holds 1000 bytes more than the client thinks), or a status number. */
function server(opts: { script?: Record<string, (string | number)[]>; initial?: number } = {}) {
  let offset = opts.initial ?? 0;
  let created = 0;
  const log: { method: string; offset?: number; size?: number; headers: Record<string, string> }[] = [];
  const script = { ...opts.script };
  const next = (m: string) => script[m]?.shift() ?? "ok";
  const fetchFn = (async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const headers = Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>));
    const body = init?.body as Blob | undefined;
    log.push({ method, offset: headers["Upload-Offset"] === undefined ? undefined : Number(headers["Upload-Offset"]), size: body?.size, headers });
    if (init?.signal?.aborted) throw new DOMException("aborted", "AbortError");
    const act = next(method);
    if (act === "drop") throw new TypeError("network");
    if (act === "ahead") { offset += 1000; return new Response(null, { status: 409 }); }   // the server already holds more than the client thinks
    if (typeof act === "number") return new Response(null, { status: act });
    const reply = () => {
      if (method === "POST") { created++; return new Response(null, { status: 201, headers: { Location: `/storage/v1/upload/resumable/obj-${created}` } }); }
      if (method === "HEAD") return new Response(null, { status: 200, headers: { "Upload-Offset": String(offset) } });
      if (Number(headers["Upload-Offset"]) !== offset) return new Response(null, { status: 409 });
      offset += body?.size ?? 0;
      return new Response(null, { status: 204, headers: { "Upload-Offset": String(offset) } });
    };
    const res = reply();
    if (act === "net") throw new TypeError("network");                       // the work was done, the answer was lost
    return res;
  }) as unknown as typeof fetch;
  return { fetch: fetchFn, log, received: () => offset, created: () => created, patches: () => log.filter((l) => l.method === "PATCH") };
}
const memory = (): TusStore & { data: Map<string, string> } => { const data = new Map<string, string>(); return { data, get: (k) => data.get(k) ?? null, set: (k, v) => void data.set(k, v), del: (k) => void data.delete(k) }; };
const noWait = { sleep: async () => undefined };

describe("metadata", () => {
  test("keys and base64 values, including non-Latin text", () => {
    expect(tusMetadata({ bucketName: "issue-video", objectName: "a/b.mp4" })).toBe("bucketName aXNzdWUtdmlkZW8=,objectName YS9iLm1wNA==");
    expect(tusMetadata({ caption: "পথ" })).toBe("caption " + btoa(String.fromCharCode(...new TextEncoder().encode("পথ"))));
  });
});

describe("a clean upload", () => {
  test("creates the upload, sends 6 MB chunks at the right offsets, reports progress and returns the address", async () => {
    const s = server(); const progress: [number, number][] = [];
    const r = await tusUpload(blob(14 * MB), { endpoint: ENDPOINT, headers: { authorization: "Bearer t" }, metadata: { bucketName: "issue-video" }, fetch: s.fetch, onProgress: (a, b) => progress.push([a, b]), ...noWait });
    expect(r.url).toBe("https://files.example.test/storage/v1/upload/resumable/obj-1");
    expect(s.log.map((l) => l.method)).toEqual(["POST", "PATCH", "PATCH", "PATCH"]);
    expect(s.patches().map((p) => [p.offset, p.size])).toEqual([[0, 6 * MB], [6 * MB, 6 * MB], [12 * MB, 2 * MB]]);
    expect(s.received()).toBe(14 * MB);
    expect(s.log[0].headers).toMatchObject({ "Tus-Resumable": "1.0.0", "Upload-Length": String(14 * MB), authorization: "Bearer t", "Upload-Metadata": "bucketName aXNzdWUtdmlkZW8=" });
    expect(s.patches()[0].headers["Content-Type"]).toBe("application/offset+octet-stream");
    expect(progress.at(-1)).toEqual([14 * MB, 14 * MB]);
    expect(progress.map(([a]) => a)).toEqual([0, 6 * MB, 12 * MB, 14 * MB]);
  });
  test("a small file is one chunk", async () => {
    const s = server();
    await tusUpload(blob(1000), { endpoint: ENDPOINT, fetch: s.fetch, ...noWait });
    expect(s.patches()).toHaveLength(1);
  });
});

describe("cuts and busy servers", () => {
  test("the answer to a chunk is lost: the client asks the server where it is and does not send the chunk twice", async () => {
    const s = server({ script: { PATCH: ["ok", "net"] } });
    await tusUpload(blob(14 * MB), { endpoint: ENDPOINT, fetch: s.fetch, ...noWait });
    expect(s.received()).toBe(14 * MB);
    expect(s.log.map((l) => l.method)).toEqual(["POST", "PATCH", "PATCH", "HEAD", "PATCH"]);
    expect(s.patches().map((p) => p.offset)).toEqual([0, 6 * MB, 12 * MB]);
  });
  test("a chunk that never arrived is sent again from the offset the server reports", async () => {
    const s = server({ script: { PATCH: ["ok", "drop"] } });
    await tusUpload(blob(14 * MB), { endpoint: ENDPOINT, fetch: s.fetch, ...noWait });
    expect(s.received()).toBe(14 * MB);
    expect(s.patches().map((p) => p.offset)).toEqual([0, 6 * MB, 6 * MB, 12 * MB]);
  });
  test("a busy server (503, 429) is waited for with growing delays, then the upload carries on", async () => {
    const s = server({ script: { PATCH: [503, 429, "ok"] } }); const waits: number[] = [];
    await tusUpload(blob(1000), { endpoint: ENDPOINT, fetch: s.fetch, retryDelays: [10, 20, 40], sleep: async (ms) => { waits.push(ms); } });
    expect(waits).toEqual([10, 20]);
    expect(s.received()).toBe(1000);
  });
  test("after the last delay it gives up: network or server, never a hang", async () => {
    const down = server({ script: { POST: ["drop", "drop", "drop"] } });
    await expect(tusUpload(blob(10), { endpoint: ENDPOINT, fetch: down.fetch, retryDelays: [1, 1], sleep: async () => undefined })).rejects.toMatchObject({ kind: "network" });
    const busy = server({ script: { POST: [503, 503, 503] } });
    await expect(tusUpload(blob(10), { endpoint: ENDPOINT, fetch: busy.fetch, retryDelays: [1, 1], sleep: async () => undefined })).rejects.toMatchObject({ kind: "server", status: 503 });
    expect(busy.log).toHaveLength(3);
  });
  test("a refusal (403, 413, 401) is final: no retry", async () => {
    for (const code of [401, 403, 413]) {
      const s = server({ script: { POST: [code, code] } });
      await expect(tusUpload(blob(10), { endpoint: ENDPOINT, fetch: s.fetch, ...noWait })).rejects.toMatchObject({ kind: "rejected", status: code });
      expect(s.log).toHaveLength(1);
    }
  });
  test("an offset mismatch (409) is repaired by asking the server", async () => {
    const s = server({ script: { PATCH: ["ahead"] } });
    await tusUpload(blob(2000), { endpoint: ENDPOINT, fetch: s.fetch, ...noWait });
    expect(s.received()).toBe(2000);
    expect(s.log.map((l) => l.method)).toEqual(["POST", "PATCH", "HEAD", "PATCH"]);
    expect(s.patches().map((p) => [p.offset, p.size])).toEqual([[0, 2000], [1000, 1000]]);
  });
  test("a server that never moves forward stops the upload instead of looping", async () => {
    const s = server({ script: { PATCH: [409, 409, 409, 409, 409, 409, 409] } });
    await expect(tusUpload(blob(2000), { endpoint: ENDPOINT, fetch: s.fetch, ...noWait })).rejects.toBeInstanceOf(TusError);
    expect(s.log.length).toBeLessThan(10);
  });
});

describe("stop and resume", () => {
  test("stopping ends the upload with 'aborted' and sends nothing more", async () => {
    const s = server(); const ctl = new AbortController();
    const p = tusUpload(blob(14 * MB), { endpoint: ENDPOINT, fetch: s.fetch, signal: ctl.signal, ...noWait, onProgress: (sent) => { if (sent >= 6 * MB) ctl.abort(); } });
    await expect(p).rejects.toMatchObject({ kind: "aborted" });
    expect(s.received()).toBe(6 * MB);
  });
  test("a stop during a wait is also an abort", async () => {
    const s = server({ script: { POST: [503] } }); const ctl = new AbortController();
    await expect(tusUpload(blob(10), { endpoint: ENDPOINT, fetch: s.fetch, signal: ctl.signal, retryDelays: [5], sleep: async () => { ctl.abort(); throw new TusError("aborted"); } })).rejects.toMatchObject({ kind: "aborted" });
  });
  test("with a key the address is remembered: a second call after a reload carries on from the server's offset, with no new upload", async () => {
    const store = memory();
    const s = server({ script: { PATCH: ["ok", "drop", "drop", "drop"] } });
    await expect(tusUpload(blob(14 * MB), { endpoint: ENDPOINT, fetch: s.fetch, store, key: "v1", retryDelays: [], ...noWait })).rejects.toMatchObject({ kind: "network" });
    expect(store.get("v1")).toContain("obj-1");
    const again = await tusUpload(blob(14 * MB), { endpoint: ENDPOINT, fetch: s.fetch, store, key: "v1", ...noWait });
    expect(again.resumed).toBe(true);
    expect(s.created()).toBe(1);
    expect(s.received()).toBe(14 * MB);
    expect(store.get("v1")).toBeNull();                                      // finished: nothing is kept
  });
  test("when the server no longer knows the remembered address, a new upload is made", async () => {
    const store = memory(); store.set("v1", "https://files.example.test/storage/v1/upload/resumable/old");
    const s = server({ script: { HEAD: [404] } });
    const r = await tusUpload(blob(1000), { endpoint: ENDPOINT, fetch: s.fetch, store, key: "v1", ...noWait });
    expect(r.resumed).toBe(false);
    expect(s.created()).toBe(1);
    expect(s.received()).toBe(1000);
  });
});
