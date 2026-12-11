import { describe, expect, test } from "vitest";
import { inspectVideo, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, readVideoWindows, READ_WINDOW } from "@/lib/video";
import { ftyp, tinyMp4, tinyWebm } from "../helpers/tiny-video";

const big = (u: Uint8Array) => u.length;

describe("inspectVideo: what the server decides from the start and end of a stored file (E3, G6)", () => {
  test("a good MP4 is ready, with sound and brand recorded", () => {
    const f = tinyMp4({ seconds: 30, brand: "mp42" });
    expect(inspectVideo(f, undefined, Math.max(big(f), 5000), 30)).toEqual({ ok: true, mime: "video/mp4", brand: "mp42", hasAudio: true, durationSeconds: 30 });
  });
  test("a silent video is ready with has_audio false", () => {
    const f = tinyMp4({ tracks: ["vide"], seconds: 10 });
    expect(inspectVideo(f, undefined, 5000, 10)).toMatchObject({ ok: true, hasAudio: false });
  });
  test("a photo with the same box (HEIC) is refused as a wrong type", () => {
    const f = Uint8Array.from([...ftyp("heic", ["mif1"]), ...new Array(2000).fill(0)]);
    expect(inspectVideo(f, undefined, 5000, 5)).toMatchObject({ ok: false, field: "type" });
  });
  test("an MP4 with only sound has no video track", () => {
    expect(inspectVideo(tinyMp4({ tracks: ["soun"] }), undefined, 5000, 5)).toMatchObject({ ok: false, field: "no_video" });
  });
  test("3GP (NT-V2): accepted with a video track, refused when it carries only sound (the brand alone is not enough)", () => {
    expect(inspectVideo(tinyMp4({ brand: "3gp4", compat: ["3gp4"], tracks: ["vide", "soun"], seconds: 12 }), undefined, 5000, 12)).toMatchObject({ ok: true, mime: "video/3gpp", brand: "3gp4", hasAudio: true });
    expect(inspectVideo(tinyMp4({ brand: "3gp6", compat: [], tracks: ["soun"] }), undefined, 5000, 5)).toMatchObject({ ok: false, field: "no_video" });
  });
  test("a duration above the cap plus two seconds is refused (E3)", () => {
    expect(inspectVideo(tinyMp4({ seconds: MAX_VIDEO_SECONDS + 3 }), undefined, 5000, MAX_VIDEO_SECONDS)).toMatchObject({ ok: false, field: "long" });
    expect(inspectVideo(tinyMp4({ seconds: MAX_VIDEO_SECONDS + 1 }), undefined, 5000, MAX_VIDEO_SECONDS)).toMatchObject({ ok: true });
  });
  test("a duration more than 20% off what the browser said is refused", () => {
    expect(inspectVideo(tinyMp4({ seconds: 100 }), undefined, 5000, 60)).toMatchObject({ ok: false, field: "duration" });
    expect(inspectVideo(tinyMp4({ seconds: 62 }), undefined, 5000, 60)).toMatchObject({ ok: true });
  });
  test("size outside 1 KB to the cap is refused", () => {
    expect(inspectVideo(tinyMp4(), undefined, 500, 5)).toMatchObject({ ok: false, field: "size" });
    expect(inspectVideo(tinyMp4(), undefined, MAX_VIDEO_BYTES + 1, 5)).toMatchObject({ ok: false, field: "size" });
  });
  test("an index at the end of the file is found through the tail window", () => {
    const whole = tinyMp4({ seconds: 20, moovAtEnd: true, padding: 9000 });
    const r = inspectVideo(whole.subarray(0, 800), whole.subarray(whole.length - 800), whole.length, 20);
    expect(r).toMatchObject({ ok: true, durationSeconds: 20 });
  });
  test("WebM without a duration (a phone recording) is accepted on its tracks", () => {
    const w = tinyWebm({ seconds: 5 });
    expect(inspectVideo(w, undefined, 5000, 5)).toMatchObject({ ok: true, mime: "video/webm" });
  });
});

describe("readVideoWindows: ranged reads, never the whole file", () => {
  const body = (n: number) => new Uint8Array(n).fill(1);
  test("a small file takes one request", async () => {
    const calls: string[] = [];
    const f = (async (_u: string, init?: RequestInit) => { calls.push(String((init?.headers as Record<string, string>).Range)); return new Response(body(3000), { status: 206, headers: { "content-range": "bytes 0-2999/3000" } }); }) as unknown as typeof fetch;
    const r = await readVideoWindows("https://s.test/v", f);
    expect(r?.total).toBe(3000);
    expect(r?.tail).toBeUndefined();
    expect(calls).toEqual([`bytes=0-${READ_WINDOW - 1}`]);
  });
  test("a big file takes the start and the end only", async () => {
    const calls: string[] = [];
    const f = (async (_u: string, init?: RequestInit) => {
      const rng = String((init?.headers as Record<string, string>).Range); calls.push(rng);
      return new Response(body(READ_WINDOW), { status: 206, headers: { "content-range": `bytes 0-${READ_WINDOW - 1}/15000000` } });
    }) as unknown as typeof fetch;
    const r = await readVideoWindows("https://s.test/v", f);
    expect(r?.total).toBe(15_000_000);
    expect(r?.tail?.length).toBe(READ_WINDOW);
    expect(calls).toEqual([`bytes=0-${READ_WINDOW - 1}`, `bytes=-${READ_WINDOW}`]);
  });
  test("an object that is not there gives null", async () => {
    const f = (async () => new Response("", { status: 404 })) as unknown as typeof fetch;
    expect(await readVideoWindows("https://s.test/v", f)).toBeNull();
  });
});
