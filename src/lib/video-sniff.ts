/**
 * Which kind of video a file is, from its first bytes. Shared by the browser (`video-client.ts`) and the server (`video.ts`); a unit test
 * pins the rules. The declared type follows the file name and can lie, and an "ftyp" box alone is not enough: photos (HEIC, AVIF) and audio
 * (M4A) use the same box, so the brand has to be on the allow list.
 */
export type VideoMime = "video/mp4" | "video/webm" | "video/quicktime" | "video/3gpp";

/** Major brands that mean an MP4 or MOV video. */
export const VIDEO_BRANDS = ["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "qt  "] as const;
/** Brands that are photos or audio in the same container: always refused. */
export const REJECT_BRANDS = ["heic", "heix", "mif1", "msf1", "avif", "M4A ", "M4B ", "M4P "] as const;
/**
 * 3GP brands (3gp4, 3gp5, 3gp6, 3g2a): an old phone format. Accepted since NT-V2 (the bucket takes `video/3gpp` from migration 0309), but the brand alone is
 * never enough: the server confirms a video track in the file (`inspectVideo`), because the same container also carries audio-only recordings.
 */
const THREE_GP = /^3g[p2]/;

const ascii = (b: Uint8Array, at: number) => (b.length >= at + 4 ? String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]) : "");

export interface Sniffed { mime: VideoMime; brand: string | null }

/** `null` when the bytes are not a video the project accepts (including HEIC, AVIF, M4A, M4B and M4P). */
export function sniffVideoFile(head: Uint8Array): Sniffed | null {
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return { mime: "video/webm", brand: null }; // EBML
  if (head.length < 12 || ascii(head, 4) !== "ftyp") return null;
  const major = ascii(head, 8);
  if ((REJECT_BRANDS as readonly string[]).includes(major)) return null;
  if (THREE_GP.test(major)) return { mime: "video/3gpp", brand: major };
  // Compatible brands follow the minor version: they decide an unknown major brand, and any photo or audio brand among them refuses the file.
  const size = Math.min(((head[0] << 24) | (head[1] << 16) | (head[2] << 8) | head[3]) >>> 0, head.length);
  const compat: string[] = [];
  for (let at = 16; at + 4 <= size; at += 4) compat.push(ascii(head, at));
  if (compat.some((b) => (REJECT_BRANDS as readonly string[]).includes(b)) && !(VIDEO_BRANDS as readonly string[]).includes(major)) return null;
  const known = (VIDEO_BRANDS as readonly string[]).includes(major) || compat.some((b) => (VIDEO_BRANDS as readonly string[]).includes(b));
  if (!known) return null;
  return { mime: major === "qt  " ? "video/quicktime" : "video/mp4", brand: major };
}

/** The same as `sniffVideoFile`, returning only the type. */
export const sniffVideoMime = (head: Uint8Array): VideoMime | null => sniffVideoFile(head)?.mime ?? null;
