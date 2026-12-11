import { describe, expect, test } from "vitest";
import {
  baseType, blobBytes, browserRecorderDeps, cameraFailure, chooseRecordType, estimateRecordBytes, fixWebmDuration, RecordSession, recordConstraints, RECORD_MAX_SECONDS,
  type RecorderDeps, type RecorderLike,
} from "@/lib/video-record";
import { parseWebm } from "@/lib/video-container";

describe("choosing a type", () => {
  const only = (...ok: string[]) => (t: string) => ok.includes(t);
  test("MP4 with H.264 comes first, then WebM VP9, VP8, plain WebM, in that order", () => {
    expect(chooseRecordType(() => true, true)).toBe("video/mp4;codecs=avc1.42E01E,mp4a.40.2");
    expect(chooseRecordType(only("video/webm;codecs=vp9,opus", "video/webm"), true)).toBe("video/webm;codecs=vp9,opus");
    expect(chooseRecordType(only("video/webm;codecs=vp8,opus", "video/webm"), true)).toBe("video/webm;codecs=vp8,opus");
    expect(chooseRecordType(only("video/webm"), true)).toBe("video/webm");
  });
  test("without sound the types name no audio codec", () => {
    expect(chooseRecordType(() => true, false)).toBe("video/mp4;codecs=avc1.42E01E");
    expect(chooseRecordType(only("video/webm;codecs=vp9"), false)).toBe("video/webm;codecs=vp9");
  });
  test("a browser that supports none gives null; a check that throws counts as no", () => {
    expect(chooseRecordType(() => false, true)).toBeNull();
    expect(chooseRecordType((t) => { if (t.startsWith("video/mp4")) throw new Error("boom"); return t === "video/webm"; }, false)).toBe("video/webm");
  });
  test("the base type drops the codec list", () => { expect(baseType("video/mp4;codecs=avc1.42E01E,mp4a.40.2")).toBe("video/mp4"); expect(baseType("Video/WebM")).toBe("video/webm"); });
});

describe("limits and estimates", () => {
  test("a small picture from the rear camera, sound only when asked", () => {
    const c = recordConstraints(false), v = c.video as { facingMode: { ideal: string }; width: { ideal: number }; height: { ideal: number }; frameRate: { max: number } };
    expect(c.audio).toBe(false);
    expect(v.facingMode.ideal).toBe("environment"); expect(v.width.ideal).toBe(854); expect(v.height.ideal).toBe(480); expect(v.frameRate.max).toBe(24);
    expect(recordConstraints(true).audio).toMatchObject({ echoCancellation: true });
  });
  test("about 4.5 MB a minute without sound; the cap is 180 s", () => {
    expect(estimateRecordBytes(60, false)).toBe(4_500_000);
    expect(estimateRecordBytes(60, true)).toBe(4_740_000);
    expect(RECORD_MAX_SECONDS).toBe(180);
    expect(estimateRecordBytes(RECORD_MAX_SECONDS, true)).toBeLessThan(50_000_000);
  });
  test("camera errors become the few reasons a person can act on", () => {
    expect(cameraFailure({ name: "NotAllowedError" })).toBe("denied");
    expect(cameraFailure({ name: "NotFoundError" })).toBe("no_camera");
    expect(cameraFailure({ name: "NotReadableError" })).toBe("busy");
    expect(cameraFailure(new Error("x"))).toBe("failed");
    expect(cameraFailure(null)).toBe("failed");
  });
  test("outside a browser with a camera there are no recorder parts", () => { expect(browserRecorderDeps()).toBeNull(); });
});

// A WebM the way MediaRecorder writes it: EBML header, a Segment of unknown size, an Info without a Duration, then a Cluster.
const el = (id: number[], body: number[]) => [...id, 0x80 | body.length, ...body];
function webm(withDuration?: number) {
  const info = [...el([0x2a, 0xd7, 0xb1], [0x0f, 0x42, 0x40]), ...el([0x4d, 0x80], [0x4a, 0x4b]), ...(withDuration === undefined ? [] : [0x44, 0x89, 0x88, ...new Uint8Array(new Float64Array([withDuration]).buffer).reverse()])];
  const tracks = el([0x16, 0x54, 0xae, 0x6b], el([0xae], [...el([0x83], [1]), ...el([0x86], [0x56, 0x5f, 0x56, 0x50, 0x38])]));
  const cluster = [0x1f, 0x43, 0xb6, 0x75, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, ...el([0xe7], [0]), ...el([0xa3], [0x81, 0, 0, 0x80, 1, 2, 3, 4])];
  const header = el([0x1a, 0x45, 0xdf, 0xa3], [...el([0x42, 0x82], [0x77, 0x65, 0x62, 0x6d])]);
  return new Uint8Array([...header, 0x18, 0x53, 0x80, 0x67, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, ...el([0x15, 0x49, 0xa9, 0x66], info), ...tracks, ...cluster]);
}
describe("WebM length repair", () => {
  test("a recording with no length gets the length it took; the container reader then sees it", () => {
    const raw = webm();
    expect(parseWebm(raw)?.durationSeconds ?? null).toBeNull();
    const fixed = fixWebmDuration(raw, 12_500);
    expect(fixed.length).toBeGreaterThan(raw.length);
    expect(parseWebm(fixed)).toMatchObject({ durationSeconds: 12.5, hasVideo: true });
    // everything after the Info element is unchanged
    expect(Array.from(fixed.subarray(fixed.length - 20))).toEqual(Array.from(raw.subarray(raw.length - 20)));
  });
  test("a zero length is replaced in place; a real length is left alone", () => {
    const zero = fixWebmDuration(webm(0), 3_000);
    expect(zero.length).toBe(webm(0).length);
    expect(parseWebm(zero)?.durationSeconds).toBe(3);
    const real = webm(7000);
    expect(fixWebmDuration(real, 3_000)).toBe(real);
  });
  test("anything that is not a WebM, or a number that makes no sense, is returned as it was and never throws", () => {
    const junk = new Uint8Array(100).fill(7);
    expect(fixWebmDuration(junk, 5000)).toBe(junk);
    expect(fixWebmDuration(webm(), 0)).toEqual(webm());
    expect(fixWebmDuration(webm().subarray(0, 30), 5000)).toBeInstanceOf(Uint8Array);
    expect(fixWebmDuration(new Uint8Array(0), 5000)).toHaveLength(0);
  });
});

/** Fake browser parts: a recorder that makes one chunk a second, a camera with two tracks, and a clock the test moves. */
function fakes(o: { denied?: string; type?: string; noChunks?: boolean } = {}) {
  const state = { now: 1_000_000, timers: new Map<number, { at: number; fn: () => void }>(), n: 0, stopped: [] as string[], recorder: null as FakeRecorder | null };
  class FakeRecorder implements RecorderLike {
    state = "inactive"; mimeType = o.type ?? "video/mp4;codecs=avc1.42E01E";
    ondataavailable: RecorderLike["ondataavailable"] = null; onstop: RecorderLike["onstop"] = null; onerror: RecorderLike["onerror"] = null;
    start() { this.state = "recording"; }
    stop() { this.state = "inactive"; if (!o.noChunks) this.ondataavailable?.({ data: new Blob([new Uint8Array(2000)], { type: this.mimeType }) }); this.onstop?.(); }
  }
  const stream = { getTracks: () => [{ stop: () => state.stopped.push("a") }, { stop: () => state.stopped.push("b") }] } as unknown as MediaStream;
  const deps: RecorderDeps = {
    getUserMedia: async () => { if (o.denied) throw Object.assign(new Error("x"), { name: o.denied }); return stream; },
    createRecorder: () => (state.recorder = new FakeRecorder()), isTypeSupported: () => true,
    now: () => state.now, setTimer: (fn, ms) => { const id = ++state.n; state.timers.set(id, { at: state.now + ms, fn }); return id; }, clearTimer: (id) => void state.timers.delete(id as number),
  };
  const advance = (ms: number) => { const to = state.now + ms; for (;;) { const due = [...state.timers.entries()].filter(([, t]) => t.at <= to).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; state.now = due[1].at; state.timers.delete(due[0]); due[1].fn(); } state.now = to; };
  return { deps, state, advance };
}

describe("a recording session", () => {
  test("records, stops by hand, returns the clip with its type and rounded length, and always releases the camera", async () => {
    const f = fakes(); const ticks: number[] = [];
    const s = new RecordSession(f.deps, false, { onTick: (n) => ticks.push(n) });
    await s.start();
    expect(s.preview).not.toBeNull();
    f.advance(4_200); s.stop();
    const r = await s.done;
    expect(r).toMatchObject({ mime: "video/mp4", seconds: 4, withAudio: false });
    expect(r.blob.size).toBe(2000);
    expect(f.state.stopped).toEqual(["a", "b"]);
    expect(ticks.length).toBeGreaterThan(5); expect(ticks.at(-1)!).toBeGreaterThan(3.5);
  });
  test("stops itself at the limit even if nobody taps", async () => {
    const f = fakes(); const s = new RecordSession(f.deps, true, { maxSeconds: 10 });
    await s.start(); f.advance(30_000);
    const r = await s.done;
    expect(r.seconds).toBe(10); expect(r.withAudio).toBe(true);
    expect(f.state.stopped).toHaveLength(2);
  });
  test("a WebM clip has its length written into the file", async () => {
    const f = fakes({ type: "video/webm;codecs=vp8,opus" });
    f.state.recorder = null;
    const s = new RecordSession(f.deps, true);
    await s.start();
    // the fake recorder gives a header-only WebM as its one chunk
    const rec = f.state.recorder as unknown as RecorderLike;
    rec.stop = () => { rec.state = "inactive"; rec.ondataavailable?.({ data: new Blob([webm() as unknown as BlobPart], { type: "video/webm" }) }); rec.onstop?.(); };
    f.advance(6_000); s.stop();
    const r = await s.done;
    expect(r.mime).toBe("video/webm");
    expect(parseWebm(await blobBytes(r.blob))?.durationSeconds).toBe(6);
  });
  test("retake: nothing is returned and the camera is released", async () => {
    const f = fakes(); const s = new RecordSession(f.deps, false);
    await s.start(); f.advance(2000); s.cancel();
    await expect(s.done).rejects.toMatchObject({ failure: "cancelled" });
    expect(f.state.stopped).toHaveLength(2);
  });
  test("a refused camera says why; no camera is opened and nothing is left running", async () => {
    for (const [name, why] of [["NotAllowedError", "denied"], ["NotFoundError", "no_camera"], ["NotReadableError", "busy"]]) {
      const f = fakes({ denied: name }); const s = new RecordSession(f.deps, false);
      await expect(s.start()).rejects.toMatchObject({ failure: why });
      expect(f.state.timers.size).toBe(0);
    }
  });
  test("a recorder that makes no data is a failure, not an empty file", async () => {
    const f = fakes({ noChunks: true }); const s = new RecordSession(f.deps, false);
    await s.start(); f.advance(2000); s.stop();
    await expect(s.done).rejects.toThrow();
    expect(f.state.stopped).toHaveLength(2);
  });
  test("stopping twice does nothing the second time", async () => {
    const f = fakes(); const s = new RecordSession(f.deps, false);
    await s.start(); f.advance(1500); s.stop(); s.stop();
    expect((await s.done).seconds).toBe(2);
  });
});
