import { describe, expect, test } from "vitest";
import { sniffVideoFile, sniffVideoMime } from "@/lib/video-sniff";
import { ftyp, tinyMp4, tinyWebm } from "../helpers/tiny-video";

const head = (b: number[] | Uint8Array) => Uint8Array.from(b).subarray(0, 64);

describe("video sniffing (G6): the brand decides, not just the ftyp box", () => {
  test("accepts the video brands", () => {
    for (const b of ["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V "]) expect(sniffVideoMime(head(tinyMp4({ brand: b }))), b).toBe("video/mp4");
    expect(sniffVideoMime(head(tinyMp4({ brand: "qt  ", compat: ["qt  "] })))).toBe("video/quicktime");
    expect(sniffVideoFile(head(tinyMp4({ brand: "mp42" })))?.brand).toBe("mp42");
  });
  test("refuses photos and audio that use the same box", () => {
    for (const b of ["heic", "heix", "mif1", "msf1", "avif", "M4A ", "M4B ", "M4P "]) expect(sniffVideoMime(head(ftyp(b, []))), b).toBeNull();
    expect(sniffVideoMime(head(ftyp("mif1", ["heic"])))).toBeNull();
  });
  test("accepts 3GP (NT-V2) as video/3gpp; the server still confirms a video track in the file", () => {
    expect(sniffVideoMime(head(ftyp("3gp4", ["3gp4"])))).toBe("video/3gpp");
    expect(sniffVideoMime(head(ftyp("3gp6", [])))).toBe("video/3gpp");
    expect(sniffVideoMime(head(ftyp("3g2a", [])))).toBe("video/3gpp");
    expect(sniffVideoFile(head(ftyp("3gp4", [])))?.brand).toBe("3gp4");
  });
  test("an unknown major brand is accepted only when a video brand is listed as compatible", () => {
    expect(sniffVideoMime(head(ftyp("zzzz", ["isom"])))).toBe("video/mp4");
    expect(sniffVideoMime(head(ftyp("zzzz", [])))).toBeNull();
  });
  test("recognises WebM and rejects other bytes", () => {
    expect(sniffVideoMime(head(tinyWebm()))).toBe("video/webm");
    expect(sniffVideoMime(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
    expect(sniffVideoMime(new Uint8Array(3))).toBeNull();
  });
});
