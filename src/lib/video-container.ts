/**
 * Reads the facts of a video from the container itself (no decoding): duration, whether there is a video track, whether there is sound.
 * The server reads at most a few MB with ranged reads instead of downloading the whole file (E3). Pure functions over bytes, so they are
 * unit-tested with tiny generated files.
 */
export interface ContainerFacts { durationSeconds: number | null; hasVideo: boolean; hasAudio: boolean }

const u32 = (b: Uint8Array, at: number) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;
const u64 = (b: Uint8Array, at: number) => u32(b, at) * 2 ** 32 + u32(b, at + 4);
const tag = (b: Uint8Array, at: number) => String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]);

interface Box { type: string; start: number; body: number; end: number }

/** Boxes laid end to end inside [from, to). Stops at the first box that does not fit. */
function* boxes(b: Uint8Array, from: number, to: number): Generator<Box> {
  let at = from;
  while (at + 8 <= to) {
    let size = u32(b, at);
    let head = 8;
    if (size === 1) { if (at + 16 > to) return; size = u64(b, at + 8); head = 16; }
    else if (size === 0) size = to - at;
    if (size < head || at + size > to) return;
    yield { type: tag(b, at + 4), start: at, body: at + head, end: at + size };
    at += size;
  }
}

/** Facts from a complete `moov` box (its bytes start at the box header). */
export function parseMoov(moov: Uint8Array): ContainerFacts | null {
  const top = [...boxes(moov, 0, moov.length)].find((x) => x.type === "moov");
  if (!top) return null;
  let durationSeconds: number | null = null;
  let hasVideo = false, hasAudio = false;
  for (const x of boxes(moov, top.body, top.end)) {
    if (x.type === "mvhd") {
      const v = moov[x.body];
      const scale = v === 1 ? u32(moov, x.body + 20) : u32(moov, x.body + 12);
      const dur = v === 1 ? u64(moov, x.body + 24) : u32(moov, x.body + 16);
      if (scale > 0 && dur > 0 && dur < 2 ** 53) durationSeconds = dur / scale;
    } else if (x.type === "trak") {
      for (const m of boxes(moov, x.body, x.end)) {
        if (m.type !== "mdia") continue;
        for (const h of boxes(moov, m.body, m.end)) {
          if (h.type !== "hdlr") continue;
          const kind = tag(moov, h.body + 8);
          if (kind === "vide") hasVideo = true;
          if (kind === "soun") hasAudio = true;
        }
      }
    }
  }
  return { durationSeconds, hasVideo, hasAudio };
}

/**
 * Finds `moov` for MP4 and MOV. `head` is the start of the file (at most about 4 MB). Many phones write `moov` at the end, so `tail` (the last
 * bytes of the file, with `total` the full size) is searched when it is not in the head. Returns null when it is in neither.
 */
export function parseMp4(head: Uint8Array, tail?: Uint8Array, total?: number): ContainerFacts | null {
  for (const x of boxes(head, 0, head.length)) if (x.type === "moov") return parseMoov(head.subarray(x.start, x.end));
  if (!tail || !total) return null;
  // Scan the tail for a "moov" box that ends exactly at the end of the file (or at the next top-level box that does).
  for (let k = 4; k + 4 <= tail.length; k++) {
    if (tail[k] !== 0x6d || tag(tail, k) !== "moov") continue;
    const size = u32(tail, k - 4);
    if (size >= 16 && k - 4 + size <= tail.length) {
      const f = parseMoov(tail.subarray(k - 4, k - 4 + size));
      if (f && (f.hasVideo || f.hasAudio || f.durationSeconds !== null)) return f;
    }
  }
  return null;
}

// ---- WebM (EBML) ---------------------------------------------------------------------------------------------------------------------

function vint(b: Uint8Array, at: number, keepMarker: boolean): { value: number; len: number; unknown: boolean } | null {
  if (at >= b.length) return null;
  const first = b[at];
  let len = 1;
  while (len <= 8 && !(first & (0x80 >> (len - 1)))) len++;
  if (len > 8 || at + len > b.length) return null;
  let value = keepMarker ? first : first & (0xff >> len);
  let allOnes = (first & (0xff >> len)) === 0xff >> len;
  for (let i = 1; i < len; i++) { value = value * 256 + b[at + i]; if (b[at + i] !== 0xff) allOnes = false; }
  return { value, len, unknown: !keepMarker && allOnes };
}

const ID = { EBML: 0x1a45dfa3, SEGMENT: 0x18538067, INFO: 0x1549a966, TRACKS: 0x1654ae6b, ENTRY: 0xae, TYPE: 0x83, SCALE: 0x2ad7b1, DURATION: 0x4489, DOCTYPE: 0x4282 };

function* elements(b: Uint8Array, from: number, to: number): Generator<{ id: number; body: number; end: number }> {
  let at = from;
  while (at < to) {
    const id = vint(b, at, true);
    if (!id) return;
    const size = vint(b, at + id.len, false);
    if (!size) return;
    const body = at + id.len + size.len;
    const end = size.unknown ? to : Math.min(body + size.value, to);
    yield { id: id.value, body, end };
    if (end <= at) return;
    at = end;
  }
}

/** Facts from the start of a WebM or Matroska file (the segment info and track list sit at the front). Null when it is not an EBML file. */
export function parseWebm(b: Uint8Array): (ContainerFacts & { docType: string | null }) | null {
  let docType: string | null = null;
  let seg: { body: number; end: number } | null = null;
  for (const e of elements(b, 0, b.length)) {
    if (e.id === ID.EBML) for (const h of elements(b, e.body, e.end)) { if (h.id === ID.DOCTYPE) docType = String.fromCharCode(...b.subarray(h.body, h.end)); }
    else if (e.id === ID.SEGMENT) { seg = e; break; }
  }
  if (!seg) return docType === null ? null : { docType, durationSeconds: null, hasVideo: false, hasAudio: false };
  let scale = 1_000_000;
  let duration: number | null = null;
  let hasVideo = false, hasAudio = false;
  for (const e of elements(b, seg.body, seg.end)) {
    if (e.id === ID.INFO) {
      for (const i of elements(b, e.body, e.end)) {
        if (i.id === ID.SCALE) scale = b.subarray(i.body, i.end).reduce((a, x) => a * 256 + x, 0) || scale;
        if (i.id === ID.DURATION) {
          const dv = new DataView(b.buffer, b.byteOffset + i.body, i.end - i.body);
          duration = i.end - i.body === 8 ? dv.getFloat64(0) : i.end - i.body === 4 ? dv.getFloat32(0) : null;
        }
      }
    } else if (e.id === ID.TRACKS) {
      for (const t of elements(b, e.body, e.end)) {
        if (t.id !== ID.ENTRY) continue;
        for (const f of elements(b, t.body, t.end)) {
          if (f.id !== ID.TYPE) continue;
          const kind = b[f.body];
          if (kind === 1) hasVideo = true;
          if (kind === 2) hasAudio = true;
        }
      }
    }
  }
  return { docType, durationSeconds: duration !== null && Number.isFinite(duration) && duration > 0 ? (duration * scale) / 1e9 : null, hasVideo, hasAudio };
}
