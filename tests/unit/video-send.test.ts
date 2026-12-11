import { afterEach, describe, expect, test, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import { memoryStore } from "@/lib/media-queue";
import { classifyVideoError, uploadVideo, type CheckedVideo, type ResumableEnv } from "@/lib/video-client";
import { afterReportsSent, discardVideo, flushVideos, holdVideoForReport, listWaitingVideos, mayHaveWaitingVideos, sendVideoNow, type SendEnv } from "@/lib/video-send";

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

const MB = 1024 * 1024;
const video = (size = 14 * MB): CheckedVideo => ({ file: new File([new Uint8Array(size)], "v.mp4", { type: "video/mp4" }), mime: "video/mp4", seconds: 20 });
const RZ = { endpoint: "https://files.test/storage/v1/upload/resumable", bucket: "issue-video", object_name: "iss/obj.mp4", chunk_bytes: 6 * MB };
const json = (data: unknown, status = 200) => new Response(JSON.stringify({ data }), { status, headers: { "Content-Type": "application/json" } });

/** A fake server for the project API and for storage (signed PUT and TUS). `faults` lists what to do to the next TUS request of a method. */
function world(o: { resumable?: boolean; tus?: Record<string, (string | number)[]>; completeStatus?: number; slotStatus?: number } = {}) {
  const log: string[] = []; const seen: { url: string; headers: Record<string, string> }[] = [];
  let tusOffset = 0, slots = 0, tusCreated = 0;
  const faults = { ...o.tus };
  const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET"; const headers = Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>));
    log.push(`${method} ${url.replace("https://files.test", "")}`); seen.push({ url, headers });
    if (url.startsWith("/api/v1/issues/JK-1/video")) {
      if (url.endsWith("/video") && method === "POST") { if (o.slotStatus) return new Response(JSON.stringify({ code: "rate_limited", field_errors: { video: "daily_limit" } }), { status: o.slotStatus }); slots++; return json({ id: `m${slots}`, upload: { signed_url: `https://files.test/signed/m${slots}`, path: RZ.object_name, ...(o.resumable ? { resumable: RZ } : {}) } }, 201); }
      if (url.endsWith("/complete")) return o.completeStatus ? new Response(JSON.stringify({ code: "validation_failed", field_errors: { type: "bad" } }), { status: o.completeStatus }) : json({ status: "ready" });
      return json({});
    }
    if (url.startsWith("https://files.test/signed")) return new Response("{}", { status: 200 });
    if (url.startsWith(RZ.endpoint)) {
      const act = faults[method]?.shift() ?? "ok";
      if (act === "drop") throw new TypeError("network");
      if (typeof act === "number") return new Response(null, { status: act });
      if (method === "POST") { tusCreated++; return new Response(null, { status: 201, headers: { Location: `${RZ.endpoint}/u1` } }); }
      if (method === "HEAD") return new Response(null, { status: 200, headers: { "Upload-Offset": String(tusOffset) } });
      if (Number(headers["Upload-Offset"]) !== tusOffset) return new Response(null, { status: 409 });
      tusOffset += (init?.body as Blob).size; return new Response(null, { status: 204, headers: { "Upload-Offset": String(tusOffset) } });
    }
    return new Response("?", { status: 500 });
  });
  vi.stubGlobal("fetch", fetchFn);
  return { fetch: fetchFn as unknown as typeof fetch, log, seen, offset: () => tusOffset, slots: () => slots, tusCreated: () => tusCreated };
}
const memEnv = () => { const d = new Map<string, string>(); return { get: (k: string) => d.get(k) ?? null, set: (k: string, v: string) => void d.set(k, v), del: (k: string) => void d.delete(k), d }; };
const resumable = (store: ResumableEnv["store"] = memEnv(), token: string | null = "tok"): ResumableEnv => ({ accessToken: async () => token, anonKey: "anon", store });
const noPoster = async () => null;

describe("resumable upload on a slot", () => {
  test("sends 6 MB chunks with the person's token and the object name, then asks the server to check the file", async () => {
    const w = world({ resumable: true }); const progress: number[] = [];
    await uploadVideo("JK-1", video(), "", w.fetch, noPoster, { resumable: resumable(), key: "k1", retryDelays: [], onProgress: (a) => progress.push(a) });
    expect(w.log.filter((l) => !l.includes("signed")).map((l) => l.replace(/ \/storage\/v1\/upload\/resumable(\/u1)?/, " TUS"))).toEqual(["POST /api/v1/issues/JK-1/video", "POST TUS", "PATCH TUS", "PATCH TUS", "PATCH TUS", "POST /api/v1/issues/JK-1/video/m1/complete"]);
    expect(w.log.some((l) => l.includes("/signed/"))).toBe(false);
    const create = w.seen.find((x) => x.url === RZ.endpoint)!;
    expect(create.headers).toMatchObject({ authorization: "Bearer tok", apikey: "anon", "Tus-Resumable": "1.0.0" });
    expect(create.headers["Upload-Metadata"]).toContain("objectName " + btoa("iss/obj.mp4"));
    expect(w.offset()).toBe(14 * MB);
    expect(progress.at(-1)).toBe(14 * MB);
  });
  test("a cut connection keeps the slot; the next call with the same key resumes the same upload with no new slot", async () => {
    const env = memEnv();
    const w = world({ resumable: true, tus: { PATCH: ["ok", "drop"] } });
    await expect(uploadVideo("JK-1", video(), "", w.fetch, noPoster, { resumable: resumable(env), key: "k1", retryDelays: [] })).rejects.toMatchObject({ status: 0 });
    expect(w.log.some((l) => l.startsWith("DELETE"))).toBe(false);          // the slot was NOT cancelled
    expect(w.offset()).toBe(6 * MB);
    const slotsBefore = w.slots();
    await uploadVideo("JK-1", video(), "", w.fetch, noPoster, { resumable: resumable(env), key: "k1", retryDelays: [] });
    expect(w.slots()).toBe(slotsBefore);                                      // no second slot
    expect(w.tusCreated()).toBe(1);                                           // no second TUS upload
    expect(w.offset()).toBe(14 * MB);
    expect(w.log.at(-1)).toContain("/video/m1/complete");
    expect(env.d.size).toBe(0);                                               // nothing left remembered
  });
  test("the resumable path refused (no policy, 403): the same slot is sent with the plain signed upload", async () => {
    const w = world({ resumable: true, tus: { POST: [403] } });
    await uploadVideo("JK-1", video(1000), "", w.fetch, noPoster, { resumable: resumable(), key: "k1", retryDelays: [] });
    expect(w.log.some((l) => l.startsWith("PUT /signed/m1"))).toBe(true);
    expect(w.log.some((l) => l.startsWith("DELETE"))).toBe(false);
    expect(w.log.at(-1)).toContain("/video/m1/complete");
  });
  test("no token or no key to the project: plain upload, and the resumable address is never called", async () => {
    const w = world({ resumable: true });
    await uploadVideo("JK-1", video(1000), "", w.fetch, noPoster, { resumable: resumable(memEnv(), null), retryDelays: [] });
    expect(w.log.some((l) => l.includes("/upload/resumable"))).toBe(false);
    expect(w.log.some((l) => l.startsWith("PUT /signed/"))).toBe(true);
  });
  test("a slot remembered from earlier that storage no longer accepts is cancelled and replaced", async () => {
    const env = memEnv();
    env.set("slot:k1", JSON.stringify({ id: "old", upload: { signed_url: "https://files.test/signed/old", resumable: RZ } }));
    const w = world({ resumable: true, tus: { POST: [403] } });
    await uploadVideo("JK-1", video(1000), "", w.fetch, noPoster, { resumable: resumable(env), key: "k1", retryDelays: [] });
    expect(w.log).toContain("DELETE /api/v1/issues/JK-1/video/old");
    expect(w.log.some((l) => l.startsWith("PUT /signed/m1"))).toBe(true);
  });
  test("the server refusing the finished file cancels the slot and forgets it", async () => {
    const env = memEnv(); const w = world({ resumable: true, completeStatus: 422 });
    await expect(uploadVideo("JK-1", video(1000), "", w.fetch, noPoster, { resumable: resumable(env), key: "k1", retryDelays: [] })).rejects.toMatchObject({ status: 422 });
    expect(w.log).toContain("DELETE /api/v1/issues/JK-1/video/m1");
    expect(env.d.size).toBe(0);
  });
});

describe("what an error means for the queue", () => {
  test("no signal, server faults, sign-in and busy are retried; the daily limit, bad files and a switched-off feature are refused with a reason", () => {
    expect(classifyVideoError(new ApiError("network", 0))).toEqual({ kind: "retry" });
    expect(classifyVideoError(new ApiError("internal_error", 503))).toEqual({ kind: "retry" });
    expect(classifyVideoError(new ApiError("unauthenticated", 401))).toEqual({ kind: "retry" });
    expect(classifyVideoError(new ApiError("rate_limited", 429))).toEqual({ kind: "retry" });
    expect(classifyVideoError(new ApiError("rate_limited", 429, { video: "daily_limit" }))).toEqual({ kind: "refused", reason: "daily_limit" });
    expect(classifyVideoError(new ApiError("validation_failed", 422, { type: "bad" }))).toEqual({ kind: "refused", reason: "type" });
    expect(classifyVideoError(new ApiError("feature_disabled", 404))).toEqual({ kind: "refused", reason: "off" });
    expect(classifyVideoError(new ApiError("unavailable", 503))).toEqual({ kind: "refused", reason: "off" });
    expect(classifyVideoError(new Error("odd"))).toEqual({ kind: "retry" });
  });
});

describe("send now, or keep on the phone", () => {
  const env = (store = memoryStore(), extra: Partial<SendEnv> = {}): SendEnv & { store: ReturnType<typeof memoryStore> } => ({ store, poster: noPoster, retryDelays: [], ...extra }) as SendEnv & { store: ReturnType<typeof memoryStore> };
  test("a video that goes is not kept", async () => {
    const e = env(); e.fetch = world().fetch;
    expect(await sendVideoNow("JK-1", video(1000), "q1", e)).toEqual({ kind: "sent" });
    expect(e.store.map.size).toBe(0);
  });
  test("no signal: the video is kept with its reference, and the flag lets the app find it later", async () => {
    const e = env(); e.fetch = (async () => { throw new TypeError("offline"); }) as unknown as typeof fetch;
    expect(await sendVideoNow("JK-1", video(1000), "q1", e)).toEqual({ kind: "queued" });
    expect(e.store.map.get("q1")).toMatchObject({ ref: "JK-1", state: "waiting", seconds: 20 });
    expect(mayHaveWaitingVideos()).toBe(true);
  });
  test("no signal and nowhere to keep it: says so, never throws", async () => {
    const e = env(null as never); e.fetch = (async () => { throw new TypeError("offline"); }) as unknown as typeof fetch;
    expect(await sendVideoNow("JK-1", video(1000), "q1", e)).toEqual({ kind: "not_saved", why: "no_storage" });
  });
  test("the daily limit is refused, not kept", async () => {
    const e = env(); e.fetch = world({ slotStatus: 429 }).fetch;
    expect(await sendVideoNow("JK-1", video(1000), "q1", e)).toEqual({ kind: "refused", reason: "daily_limit" });
    expect(e.store.map.size).toBe(0);
  });
  test("the daily limit with the file saved first: the saved copy is removed too", async () => {
    const e = env(); e.fetch = world({ slotStatus: 429 }).fetch;
    expect(await sendVideoNow("JK-1", video(1000), "q1", e, { keepFirst: true })).toEqual({ kind: "refused", reason: "daily_limit" });
    expect(e.store.map.size).toBe(0);
    expect(localStorage.getItem("jonokotha:media-waiting")).toBeNull();
  });
  test("a video held for an offline report goes after the report is sent, then nothing is left", async () => {
    const e = env(); e.fetch = world().fetch;
    expect(await holdVideoForReport("q9", video(1000), e)).toBe("saved");
    expect(e.store.map.get("q9")!.ref).toBeNull();
    // before the report is sent nothing is uploaded
    expect((await flushVideos(e)).sent).toEqual([]);
    const out = await afterReportsSent([{ id: "q9", ref: "JK-1" }, { id: "other", ref: "JK-5" }], e);
    expect(out.sent).toEqual(["q9"]);
    expect(e.store.map.size).toBe(0);
    expect(mayHaveWaitingVideos()).toBe(false);
  });
  test("several runs asked for at once (the connection coming back twice) upload each video once", async () => {
    const e = env(); const w = world(); e.fetch = w.fetch;
    await holdVideoForReport("q9", video(1000), e);
    const [a, b] = await Promise.all([afterReportsSent([{ id: "q9", ref: "JK-1" }], e), afterReportsSent([{ id: "q9", ref: "JK-1" }], e)]);
    expect([...a.sent, ...b.sent]).toEqual(["q9"]);
    expect(w.slots()).toBe(1);
  });
  test("a background run that meets a video still being sent waits for it and does not start a second upload", async () => {
    const e = env(); const w = world(); e.fetch = w.fetch;
    await holdVideoForReport("q1", video(1000), e);
    const now = sendVideoNow("JK-1", video(1000), "q1", e, { keepFirst: true });
    await vi.waitFor(() => expect(w.slots()).toBe(1));
    const run = afterReportsSent([{ id: "q1", ref: "JK-1" }], e);
    expect(await now).toEqual({ kind: "sent" });
    await run;
    expect(w.slots()).toBe(1);
    expect(e.store.map.size).toBe(0);
  });
  test("a waiting video can be listed and discarded; its remembered upload goes with it", async () => {
    const e = env(); e.fetch = (async () => { throw new TypeError("offline"); }) as unknown as typeof fetch;
    const tus = memEnv(); e.resumable = resumable(tus); tus.set("slot:q1", "{}"); tus.set("tus:q1", "x");
    await sendVideoNow("JK-1", video(1000), "q1", e);
    expect((await listWaitingVideos(e)).map((v) => v.id)).toEqual(["q1"]);
    await discardVideo("q1", e);
    expect(e.store.map.size).toBe(0); expect(tus.d.size).toBe(0); expect(mayHaveWaitingVideos()).toBe(false);
  });
});
