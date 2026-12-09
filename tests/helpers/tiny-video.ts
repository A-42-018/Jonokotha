// Tiny hand-built MP4 and WebM files for tests: only the boxes and elements the container reader looks at. No real video data, no copied files.
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
export const box = (type: string, ...parts: number[][]): number[] => { const body = parts.flat(); return [...be32(8 + body.length), ...text(type), ...body]; };

export const ftyp = (brand: string, compat: string[] = []) => box("ftyp", text(brand), be32(0), ...compat.map(text));
const mvhd = (seconds: number, scale = 1000) => box("mvhd", [0, 0, 0, 0], be32(0), be32(0), be32(scale), be32(Math.round(seconds * scale)), new Array(80).fill(0));
const trak = (handler: string) => box("trak", box("mdia", box("hdlr", [0, 0, 0, 0], be32(0), text(handler), new Array(12).fill(0), [0])));
export const moov = (seconds: number, tracks: ("vide" | "soun")[]) => box("moov", mvhd(seconds), ...tracks.map(trak));

export interface Mp4Opts { brand?: string; compat?: string[]; seconds?: number; tracks?: ("vide" | "soun")[]; moovAtEnd?: boolean; padding?: number }
export function tinyMp4(o: Mp4Opts = {}): Uint8Array {
  const head = ftyp(o.brand ?? "isom", o.compat ?? ["isom", "mp42"]);
  const mdat = box("mdat", new Array(o.padding ?? 2000).fill(7));
  const mv = moov(o.seconds ?? 5, o.tracks ?? ["vide", "soun"]);
  return Uint8Array.from(o.moovAtEnd ? [...head, ...mdat, ...mv] : [...head, ...mv, ...mdat]);
}

const vint = (n: number) => (n < 127 ? [0x80 | n] : [0x40 | (n >> 8), n & 255]);
const el = (id: number[], body: number[]) => [...id, ...vint(body.length), ...body];
export function tinyWebm(o: { seconds?: number; tracks?: (1 | 2)[]; docType?: string } = {}): Uint8Array {
  const dur = new Uint8Array(8); new DataView(dur.buffer).setFloat64(0, (o.seconds ?? 5) * 1000);          // default scale 1,000,000 ns = 1 ms units
  const header = el([0x1a, 0x45, 0xdf, 0xa3], el([0x42, 0x82], text(o.docType ?? "webm")));
  const info = el([0x15, 0x49, 0xa9, 0x66], [...el([0x2a, 0xd7, 0xb1], [0x0f, 0x42, 0x40]), ...el([0x44, 0x89], [...dur])]);
  const tracks = el([0x16, 0x54, 0xae, 0x6b], (o.tracks ?? [1, 2]).flatMap((t) => el([0xae], el([0x83], [t]))));
  return Uint8Array.from([...header, ...el([0x18, 0x53, 0x80, 0x67], [...info, ...tracks])]);
}
