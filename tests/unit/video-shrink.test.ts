import { describe, expect, test } from "vitest";
import { needsShrink, shrinkPlan, shrinkVideo, SHRINK_OFFER_BYTES, type CanvasLike, type ShrinkDeps, type VideoLike } from "@/lib/video-shrink";
import type { RecorderLike } from "@/lib/video-record";

describe("when to offer 'make smaller' and what it makes", () => {
  test("offered above 15 MB and above the upload cap, not below", () => {
    expect(SHRINK_OFFER_BYTES).toBe(15_000_000);
    expect(needsShrink(14_999_999)).toBe(false);
    expect(needsShrink(15_000_001)).toBe(true);
    expect(needsShrink(80_000_000)).toBe(true);
  });
  test("the short side becomes 480 with even sides; a small source is never made larger", () => {
    expect(shrinkPlan(1920, 1080, 60, false)).toMatchObject({ width: 854, height: 480, fps: 24, videoBps: 600_000, estimateBytes: 4_500_000 });
    expect(shrinkPlan(1080, 1920, 60, false)).toMatchObject({ width: 480, height: 854 });
    expect(shrinkPlan(640, 360, 10, true)).toMatchObject({ width: 640, height: 360 });
    expect(shrinkPlan(1001, 563, 10, false).width % 2).toBe(0);
    expect(shrinkPlan(0, 0, 10, false)).toMatchObject({ width: 854, height: 480 });
  });
});

/** Fake browser parts. The test moves the clock and the video by hand. */
function fakes(o: { seconds?: number; width?: number; height?: number; types?: string[]; noChunks?: boolean; playFails?: boolean; unreadable?: boolean } = {}) {
  const st = { now: 0, draws: 0, timers: new Map<number, { every: number; fn: () => void }>(), n: 0, revoked: [] as string[], recorder: null as FakeRec | null, video: null as FakeVideo | null, canvas: null as { width: number; height: number } | null };
  class FakeRec implements RecorderLike {
    state = "inactive"; mimeType = "video/mp4;codecs=avc1.42E01E";
    ondataavailable: RecorderLike["ondataavailable"] = null; onstop: RecorderLike["onstop"] = null; onerror: RecorderLike["onerror"] = null;
    start() { this.state = "recording"; }
    stop() { this.state = "inactive"; if (!o.noChunks) this.ondataavailable?.({ data: new Blob([new Uint8Array(3000)], { type: "video/mp4" }) }); this.onstop?.(); }
  }
  class FakeVideo implements VideoLike {
    src = ""; muted = false; playsInline = false; preload = ""; currentTime = 0; duration = o.seconds ?? 20; videoWidth = o.width ?? 1920; videoHeight = o.height ?? 1080;
    onloadedmetadata: (() => void) | null = null; onended: (() => void) | null = null; onerror: (() => void) | null = null;
    async play() { if (o.playFails) throw new Error("blocked"); }
    pause() { /* nothing */ } removeAttribute() { /* nothing */ }
    set source(_: string) { /* unused */ }
  }
  const deps: ShrinkDeps = {
    createVideo: () => {
      const v = new FakeVideo(); st.video = v;
      Object.defineProperty(v, "src", { set(this: FakeVideo) { queueMicrotask(() => (o.unreadable ? this.onerror?.() : this.onloadedmetadata?.())); }, get: () => "blob:x" });
      return v;
    },
    createCanvas: () => { const c = { width: 0, height: 0, getContext: () => ({ drawImage: () => { st.draws++; } }), captureStream: () => ({ addTrack: () => undefined, getAudioTracks: () => [] }) as unknown as MediaStream }; st.canvas = c; return c as unknown as CanvasLike; },
    createRecorder: () => (st.recorder = new FakeRec()), isTypeSupported: (t) => (o.types ?? [t]).includes(t),
    objectUrl: () => "blob:x", revoke: (u) => void st.revoked.push(u),
    setTimer: (fn, every) => { const id = ++st.n; st.timers.set(id, { every, fn }); return id; }, clearTimer: (id) => void st.timers.delete(id as number), now: () => st.now,
  };
  const tick = (ms: number, videoTime?: number) => { st.now += ms; if (videoTime !== undefined && st.video) st.video.currentTime = videoTime; for (const t of [...st.timers.values()]) t.fn(); };
  return { deps, st, tick };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("making a video smaller", () => {
  test("plays the file into a 480p canvas, records it, reports progress and returns the smaller clip; the object address is released", async () => {
    const f = fakes({ seconds: 20 }); const progress: number[] = [];
    const p = shrinkVideo(new Blob([new Uint8Array(2000)]), { deps: f.deps, onProgress: (x) => progress.push(x) });
    await flush();
    expect(f.st.canvas).toMatchObject({ width: 854, height: 480 });
    f.tick(500, 5); f.tick(500, 10); f.tick(500, 15); f.tick(500, 20);
    f.st.video!.onended?.();
    const r = await p;
    expect(r).toMatchObject({ mime: "video/mp4", seconds: 20, withAudio: false });
    expect(r.blob.size).toBe(3000);
    expect(progress.slice(0, 4)).toEqual([0.25, 0.5, 0.75, 1]); expect(progress.at(-1)).toBe(1);
    expect(f.st.draws).toBeGreaterThan(0);
    expect(f.st.video!.muted).toBe(true);
    expect(f.st.revoked).toContain("blob:x");
    expect(f.st.timers.size).toBe(0);
  });
  test("stopping from outside ends it with 'cancelled', releases everything and returns nothing", async () => {
    const f = fakes(); const ctl = new AbortController();
    const p = shrinkVideo(new Blob([new Uint8Array(2000)]), { deps: f.deps, signal: ctl.signal });
    await flush(); f.tick(500, 3); ctl.abort();
    await expect(p).rejects.toMatchObject({ failure: "cancelled" });
    expect(f.st.timers.size).toBe(0); expect(f.st.revoked).toContain("blob:x");
  });
  test("a video that stops moving is given up on instead of waiting for ever", async () => {
    const f = fakes(); const p = shrinkVideo(new Blob([new Uint8Array(2000)]), { deps: f.deps, stallMs: 5000 });
    await flush(); f.tick(1000, 2); f.tick(3000, 2); f.tick(3000, 2);
    await expect(p).rejects.toMatchObject({ failure: "stalled" });
  });
  test("no recorder type, no browser parts, an unreadable file, a blocked player or no data each give a clear failure", async () => {
    await expect(shrinkVideo(new Blob([]), { deps: null })).rejects.toMatchObject({ failure: "unsupported" });
    await expect(shrinkVideo(new Blob([]), { deps: fakes({ types: [] }).deps })).rejects.toMatchObject({ failure: "unsupported" });
    await expect(shrinkVideo(new Blob([]), { deps: fakes({ unreadable: true }).deps })).rejects.toMatchObject({ failure: "unreadable" });
    await expect(shrinkVideo(new Blob([]), { deps: fakes({ playFails: true }).deps })).rejects.toMatchObject({ failure: "failed" });
    const none = fakes({ noChunks: true }); const p = shrinkVideo(new Blob([]), { deps: none.deps });
    await flush(); none.tick(500, 20); none.st.video!.onended?.();
    await expect(p).rejects.toMatchObject({ failure: "failed" });
  });
  test("an already stopped request does not start", async () => {
    const ctl = new AbortController(); ctl.abort();
    await expect(shrinkVideo(new Blob([]), { deps: fakes().deps, signal: ctl.signal })).rejects.toMatchObject({ failure: "cancelled" });
  });
  test("sound is kept only when asked for", async () => {
    const f = fakes(); const p = shrinkVideo(new Blob([new Uint8Array(2000)]), { deps: f.deps, withAudio: true });
    await flush(); f.tick(500, 20); f.st.video!.onended?.();
    expect(await p).toMatchObject({ withAudio: true });
    expect(f.st.video!.muted).toBe(false);
  });
});
