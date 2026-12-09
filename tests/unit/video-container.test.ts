import { describe, expect, test } from "vitest";
import { parseMp4, parseWebm } from "@/lib/video-container";
import { tinyMp4, tinyWebm } from "../helpers/tiny-video";

describe("MP4 and MOV container facts (E3: no full download)", () => {
  test("reads duration, video and sound from a moov at the front", () => {
    const f = parseMp4(tinyMp4({ seconds: 12, tracks: ["vide", "soun"] }));
    expect(f).toEqual({ durationSeconds: 12, hasVideo: true, hasAudio: true });
  });
  test("has_audio is false for a silent video", () => {
    expect(parseMp4(tinyMp4({ seconds: 3, tracks: ["vide"] }))).toEqual({ durationSeconds: 3, hasVideo: true, hasAudio: false });
  });
  test("an audio-only file has no video track", () => {
    expect(parseMp4(tinyMp4({ tracks: ["soun"] }))?.hasVideo).toBe(false);
  });
  test("finds a moov that sits at the end of the file, using the tail", () => {
    const whole = tinyMp4({ seconds: 20, moovAtEnd: true, padding: 6000 });
    const head = whole.subarray(0, 1000);
    const tail = whole.subarray(whole.length - 1000);
    expect(parseMp4(head)).toBeNull();
    expect(parseMp4(head, tail, whole.length)).toEqual({ durationSeconds: 20, hasVideo: true, hasAudio: true });
  });
  test("garbage gives null, not a crash", () => {
    expect(parseMp4(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toBeNull();
    expect(parseMp4(new Uint8Array(0))).toBeNull();
  });
});

describe("WebM container facts", () => {
  test("reads the doc type, duration and tracks", () => {
    expect(parseWebm(tinyWebm({ seconds: 7, tracks: [1, 2] }))).toEqual({ docType: "webm", durationSeconds: 7, hasVideo: true, hasAudio: true });
  });
  test("a silent recording has no audio track", () => {
    expect(parseWebm(tinyWebm({ tracks: [1] }))?.hasAudio).toBe(false);
  });
  test("a file with no EBML header is not WebM", () => {
    expect(parseWebm(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]))).toBeNull();
  });
});
