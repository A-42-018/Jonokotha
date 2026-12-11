import { describe, expect, test } from "vitest";
import { attachRef, drainVideos, hasRoom, idbStore, MAX_AUTO_ATTEMPTS, memoryStore, requeueVideo, saveVideo, type QueuedVideo } from "@/lib/media-queue";

const clip = (id: string, over: Partial<QueuedVideo> = {}) => ({ id, ref: null as string | null, blob: new Blob([new Uint8Array(2000)]), mime: "video/mp4", seconds: 10, caption: "", ...over });
const yes = async () => true;

describe("keeping a video on the phone", () => {
  test("saves a video with its report's id and no reference yet", async () => {
    const s = memoryStore();
    expect(await saveVideo(s, clip("q1"), yes)).toBe("saved");
    expect(s.map.get("q1")).toMatchObject({ id: "q1", ref: null, state: "waiting", attempts: 0 });
    expect(typeof s.map.get("q1")!.createdAt).toBe("string");
  });
  test("a full phone and a browser with no storage are said apart, and nothing throws", async () => {
    expect(await saveVideo(memoryStore(), clip("q1"), async () => false)).toBe("no_room");
    expect(await saveVideo(null, clip("q1"), yes)).toBe("no_storage");
    const broken = { ...memoryStore(), put: async () => { throw new Error("quota"); } };
    expect(await saveVideo(broken, clip("q1"), yes)).toBe("no_room");
  });
  test("room check: needs the file plus slack; a browser that cannot say counts as room", async () => {
    expect(await hasRoom(10_000_000, async () => ({ quota: 1_000_000_000, usage: 10_000_000 }))).toBe(true);
    expect(await hasRoom(10_000_000, async () => ({ quota: 20_000_000, usage: 5_000_000 }))).toBe(false);
    expect(await hasRoom(10_000_000, async () => ({}))).toBe(true);
    expect(await hasRoom(10_000_000, async () => { throw new Error("x"); })).toBe(true);
    expect(await hasRoom(10_000_000, undefined)).toBe(true);
  });
  test("no IndexedDB in the browser gives no store", () => { expect(idbStore(undefined)).toBeNull(); });
  test("the reference is attached when the report has been sent", async () => {
    const s = memoryStore(); await saveVideo(s, clip("q1"), yes);
    expect(await attachRef(s, "q1", "JK-1")).toBe(true);
    expect(s.map.get("q1")!.ref).toBe("JK-1");
    expect(await attachRef(s, "nope", "JK-2")).toBe(false);
    expect(await attachRef(null, "q1", "JK-1")).toBe(false);
  });
});

describe("sending what is waiting", () => {
  const setup = async () => { const s = memoryStore(); for (const [id, ref, at] of [["a", "JK-1", "2026-01-01"], ["b", "JK-2", "2026-01-02"], ["c", null, "2026-01-03"], ["d", "JK-4", "2026-01-04"]] as const) await saveVideo(s, clip(id, { ref, createdAt: at }), yes); return s; };
  test("sends in order, only videos whose report has a reference, and removes each one that went", async () => {
    const s = await setup(); const order: string[] = [];
    const out = await drainVideos(s, async (v) => { order.push(v.id); return { kind: "sent" }; });
    expect(order).toEqual(["a", "b", "d"]);
    expect(out.sent).toEqual(["a", "b", "d"]);
    expect([...s.map.keys()]).toEqual(["c"]);
  });
  test("stops at the first video that needs a retry and counts the try", async () => {
    const s = await setup(); const order: string[] = [];
    const out = await drainVideos(s, async (v) => { order.push(v.id); return v.id === "b" ? { kind: "retry" } : { kind: "sent" }; });
    expect(order).toEqual(["a", "b"]);
    expect(out).toMatchObject({ sent: ["a"], stoppedAt: "b" });
    expect(s.map.get("b")).toMatchObject({ attempts: 1, state: "waiting" });
    expect(s.map.has("d")).toBe(true);
  });
  test("a refused video is marked with the reason and the rest carry on", async () => {
    const s = await setup();
    const out = await drainVideos(s, async (v) => (v.id === "a" ? { kind: "refused", reason: "size" } : { kind: "sent" }));
    expect(out.refused).toEqual([{ id: "a", reason: "size" }]);
    expect(s.map.get("a")).toMatchObject({ state: "rejected", reason: "size" });
    expect(out.sent).toEqual(["b", "d"]);
    // a refused video is not tried again by itself
    const again = await drainVideos(s, async () => ({ kind: "sent" }));
    expect(again.sent).toEqual([]);
  });
  test("a send that throws counts as a retry, never as a crash", async () => {
    const s = await setup();
    const out = await drainVideos(s, async () => { throw new Error("boom"); });
    expect(out.stoppedAt).toBe("a");
  });
  test("after too many tries it stops trying by itself; a manual send still tries", async () => {
    const s = memoryStore(); await saveVideo(s, clip("a", { ref: "JK-1" }), yes);
    for (let i = 0; i < MAX_AUTO_ATTEMPTS; i++) await drainVideos(s, async () => ({ kind: "retry" }));
    expect(s.map.get("a")!.attempts).toBe(MAX_AUTO_ATTEMPTS);
    const calls: string[] = [];
    await drainVideos(s, async (v) => { calls.push(v.id); return { kind: "retry" }; });
    expect(calls).toEqual([]);
    await drainVideos(s, async (v) => { calls.push(v.id); return { kind: "sent" }; }, { manual: true });
    expect(calls).toEqual(["a"]);
  });
  test("one video by id; a refused one can be put back in line", async () => {
    const s = await setup(); const order: string[] = [];
    await drainVideos(s, async (v) => { order.push(v.id); return { kind: "refused", reason: "daily_limit" }; }, { only: "b" });
    expect(order).toEqual(["b"]);
    expect(s.map.get("b")!.state).toBe("rejected");
    await requeueVideo(s, "b");
    expect(s.map.get("b")).toMatchObject({ state: "waiting", attempts: 0 });
  });
  test("no store: nothing happens", async () => {
    expect(await drainVideos(null, async () => ({ kind: "sent" }))).toEqual({ sent: [], refused: [], stoppedAt: null });
  });
});
