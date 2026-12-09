/**
 * Recording a short video inside the page with `MediaRecorder` (NT-V2): choose a type the phone can make, ask for a small picture, and keep the length and the
 * data use low. The pieces that can be checked without a camera are plain functions here (type choice, limits, the WebM length repair, the recording session
 * with the browser parts passed in); `VideoRecorder.tsx` is the screen on top. NOT tried on a real phone: docs/video.md, spike 2 lists what has to be measured.
 */
export const RECORD_MAX_SECONDS = 180;
/** About 600 kbit/s at 480p and 24 frames a second is about 4.5 MB a minute before sound; sound at 32 kbit/s adds about 0.24 MB a minute. */
export const RECORD_VIDEO_BPS = 600_000;
export const RECORD_AUDIO_BPS = 32_000;
export const RECORD_WIDTH = 854;
export const RECORD_HEIGHT = 480;
export const RECORD_FPS = 24;

/** Estimated size of a recording in bytes, from the bit rates above (a guide shown to the person, not a promise). */
export const estimateRecordBytes = (seconds: number, withAudio: boolean) => Math.round(((RECORD_VIDEO_BPS + (withAudio ? RECORD_AUDIO_BPS : 0)) / 8) * seconds);

/** Types in the order of preference: MP4 with H.264 (plays everywhere), then WebM VP9, VP8, then whatever WebM the browser offers. */
export const RECORD_TYPES_WITH_AUDIO = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"] as const;
export const RECORD_TYPES_NO_AUDIO = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"] as const;

/** The first type the browser says it can record, or null when `MediaRecorder` can record none of them (the page then falls back to the phone's own camera). */
export function chooseRecordType(isSupported: (type: string) => boolean, withAudio: boolean): string | null {
  const list = withAudio ? RECORD_TYPES_WITH_AUDIO : RECORD_TYPES_NO_AUDIO;
  for (const t of list) { try { if (isSupported(t)) return t; } catch { /* a throwing check counts as "no" */ } }
  return null;
}
/** `video/mp4;codecs=...` -> `video/mp4`: the type the server and the file name use. */
export const baseType = (t: string) => t.split(";")[0].trim().toLowerCase();

/** What to ask the camera for: the rear one, a small picture, a low frame rate. `ideal` only, so a phone that cannot do it still gives a picture. */
export function recordConstraints(withAudio: boolean): MediaStreamConstraints {
  return { video: { facingMode: { ideal: "environment" }, width: { ideal: RECORD_WIDTH }, height: { ideal: RECORD_HEIGHT }, frameRate: { ideal: RECORD_FPS, max: RECORD_FPS } }, audio: withAudio ? { echoCancellation: true, noiseSuppression: true } : false };
}

export type RecordFailure = "unsupported" | "denied" | "no_camera" | "busy" | "failed";
/** Turns the error of `getUserMedia` into the few reasons a person can act on. */
export function cameraFailure(e: unknown): RecordFailure {
  const name = (e as { name?: string } | null)?.name ?? "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError" || name === "DevicesNotFoundError") return "no_camera";
  if (name === "NotReadableError" || name === "AbortError" || name === "TrackStartError") return "busy";
  return "failed";
}

// ---- WebM length repair --------------------------------------------------------------------------------------------------------------------------------
// Chrome writes a WebM from MediaRecorder with no length in the header, so the player cannot show how long it is or jump about. The server also compares the length
// in the file with the one the phone reported. This puts the real length (the time the recording took) into the `Duration` field of the `Info` element.
const ID_SEGMENT = [0x18, 0x53, 0x80, 0x67], ID_INFO = [0x15, 0x49, 0xa9, 0x66], ID_DURATION = [0x44, 0x89], ID_TIMECODE = [0x2a, 0xd7, 0xb1];

const idLen = (b: number) => (b >= 0x80 ? 1 : b >= 0x40 ? 2 : b >= 0x20 ? 3 : b >= 0x10 ? 4 : 0);
/** Size of an element: its length and value; `unknown` for the all-ones form. */
function readSize(buf: Uint8Array, at: number): { len: number; value: number; unknown: boolean } | null {
  if (at >= buf.length) return null;
  const first = buf[at];
  let len = 1; while (len <= 8 && !(first & (0x80 >> (len - 1)))) len++;
  if (len > 8 || at + len > buf.length) return null;
  let value = first & (0xff >> len), ones = value === (0xff >> len);
  for (let i = 1; i < len; i++) { value = value * 256 + buf[at + i]; if (buf[at + i] !== 0xff) ones = false; }
  return { len, value, unknown: ones };
}
const same = (buf: Uint8Array, at: number, id: number[]) => id.every((b, i) => buf[at + i] === b);
/** An 8-byte size field (always valid, whatever the number). */
const size8 = (n: number) => { const o = new Uint8Array(8); o[0] = 0x01; let v = n; for (let i = 7; i >= 1; i--) { o[i] = v % 256; v = Math.floor(v / 256); } return o; };

/**
 * Returns a copy of a WebM file whose `Duration` is `durationMs` (in the file's own time scale, 1 ms by default). Leaves the file as it is when it is not a WebM it
 * understands, when the header already has a non-zero length, or when the structure is not what a `MediaRecorder` writes. Never throws.
 */
export function fixWebmDuration(file: Uint8Array, durationMs: number): Uint8Array {
  try {
    if (!(durationMs > 0) || file.length < 40 || !same(file, 0, [0x1a, 0x45, 0xdf, 0xa3])) return file;
    // EBML header, then the Segment.
    const h = readSize(file, 4); if (!h) return file;
    const at = 4 + h.len + h.value;
    if (!same(file, at, ID_SEGMENT)) return file;
    const seg = readSize(file, at + 4); if (!seg) return file;
    let p = at + 4 + seg.len;                                          // first child of the Segment
    // Walk the children until the Info element (it comes before the first Cluster).
    for (let guard = 0; guard < 64 && p < file.length; guard++) {
      const il = idLen(file[p]); if (!il) return file;
      const sz = readSize(file, p + il); if (!sz || sz.unknown) return file;
      if (same(file, p, ID_INFO)) return patchInfo(file, p, il, sz.len, sz.value, durationMs);
      p += il + sz.len + sz.value;
    }
    return file;
  } catch { return file; }
}

function patchInfo(file: Uint8Array, at: number, il: number, sl: number, size: number, durationMs: number): Uint8Array {
  const start = at + il + sl, end = start + size;
  if (end > file.length) return file;
  // Find the time scale and an existing Duration inside Info.
  let scale = 1_000_000, durAt = -1, durLen = 0;
  for (let p = start; p < end;) {
    const l = idLen(file[p]); if (!l) return file;
    const s = readSize(file, p + l); if (!s || s.unknown) return file;
    const body = p + l + s.len;
    if (same(file, p, ID_TIMECODE)) { let v = 0; for (let i = 0; i < s.value; i++) v = v * 256 + file[body + i]; if (v > 0) scale = v; }
    if (same(file, p, ID_DURATION)) { durAt = body; durLen = s.value; }
    p = body + s.value;
  }
  const units = (durationMs * 1_000_000) / scale;                      // Duration is counted in time-scale units
  const view = (n: number) => { const b = new Uint8Array(n); const dv = new DataView(b.buffer); if (n === 4) dv.setFloat32(0, units); else dv.setFloat64(0, units); return b; };
  if (durAt >= 0) {
    if (durLen !== 4 && durLen !== 8) return file;
    const cur = new DataView(file.buffer, file.byteOffset + durAt, durLen);
    const was = durLen === 4 ? cur.getFloat32(0) : cur.getFloat64(0);
    if (was > 0) return file;                                          // already has a real length
    const out = file.slice(); out.set(view(durLen), durAt); return out;
  }
  // No Duration yet: add one (ID 2 bytes, size 1 byte = 8, 8 bytes of float) and make the Info size field 8 bytes wide so any size fits.
  const add = new Uint8Array([0x44, 0x89, 0x88, ...view(8)]);
  const newSize = size + add.length;
  const out = new Uint8Array(file.length - sl + 8 + add.length);
  out.set(file.subarray(0, at + il), 0);
  out.set(size8(newSize), at + il);
  out.set(file.subarray(start, end), at + il + 8);
  out.set(add, at + il + 8 + size);
  out.set(file.subarray(end), at + il + 8 + newSize);
  return out;
}

/** The bytes of a Blob (older browsers have no `Blob.arrayBuffer`). */
export function blobBytes(b: Blob): Promise<Uint8Array> {
  if (typeof b.arrayBuffer === "function") return b.arrayBuffer().then((x) => new Uint8Array(x));
  return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer)); r.onerror = () => reject(r.error); r.readAsArrayBuffer(b); });
}

// ---- The recording session --------------------------------------------------------------------------------------------------------------------------------
export interface RecorderLike {
  state: string; mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null; onstop: (() => void) | null; onerror: ((e: unknown) => void) | null;
  start(timeslice?: number): void; stop(): void;
}
export interface RecorderDeps {
  getUserMedia(c: MediaStreamConstraints): Promise<MediaStream>;
  createRecorder(stream: MediaStream, type: string | null, bps: { video: number; audio: number }): RecorderLike;
  isTypeSupported(t: string): boolean;
  now(): number;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(id: unknown): void;
}
export interface RecordedVideo { blob: Blob; mime: string; seconds: number; withAudio: boolean }

/** The browser's own parts, or null when this browser cannot record from the camera (the page then offers the phone's camera app instead). */
export function browserRecorderDeps(): RecorderDeps | null {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return null;
  return {
    getUserMedia: (c) => navigator.mediaDevices.getUserMedia(c),
    createRecorder: (stream, type, bps) => new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: bps.video, audioBitsPerSecond: bps.audio }) as unknown as RecorderLike,
    isTypeSupported: (t) => MediaRecorder.isTypeSupported(t),
    now: () => Date.now(), setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
  };
}

/**
 * One recording: `start()` opens the camera and records, `stop()` ends it (also done by itself at the length limit), and the result comes through `done`.
 * Chunks are collected once a second, so a crash loses at most a second. The camera is always released. WebM files get their length repaired.
 */
export class RecordSession {
  private chunks: Blob[] = [];
  private rec: RecorderLike | null = null;
  private stream: MediaStream | null = null;
  private startedAt = 0;
  private timer: unknown;
  private tick: unknown;
  private settle!: { resolve: (v: RecordedVideo) => void; reject: (e: unknown) => void };
  readonly done: Promise<RecordedVideo>;
  private stopped = false;

  constructor(private deps: RecorderDeps, readonly withAudio: boolean, private opts: { maxSeconds?: number; onTick?: (seconds: number) => void } = {}) {
    this.done = new Promise((resolve, reject) => { this.settle = { resolve, reject }; });
    this.done.catch(() => undefined);                                  // a stop before any data is reported through `done`; never an unhandled rejection
  }

  /** The camera picture, for a live preview, once `start()` has returned. */
  get preview(): MediaStream | null { return this.stream; }

  async start(): Promise<void> {
    const type = chooseRecordType((t) => this.deps.isTypeSupported(t), this.withAudio);
    let stream: MediaStream;
    try { stream = await this.deps.getUserMedia(recordConstraints(this.withAudio)); } catch (e) { throw Object.assign(new Error(cameraFailure(e)), { failure: cameraFailure(e) }); }
    this.stream = stream;
    try {
      const rec = this.deps.createRecorder(stream, type, { video: RECORD_VIDEO_BPS, audio: RECORD_AUDIO_BPS });
      this.rec = rec;
      rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) this.chunks.push(e.data); };
      rec.onerror = () => this.finish(new Error("failed"));
      rec.onstop = () => this.finish();
      rec.start(1000);
    } catch (e) { this.release(); throw Object.assign(new Error("unsupported"), { failure: "unsupported" as RecordFailure, cause: e }); }
    this.startedAt = this.deps.now();
    const max = this.opts.maxSeconds ?? RECORD_MAX_SECONDS;
    this.timer = this.deps.setTimer(() => this.stop(), max * 1000);
    if (this.opts.onTick) { const tick = () => { this.opts.onTick!(this.elapsed()); this.tick = this.deps.setTimer(tick, 500); }; tick(); }
  }

  elapsed(): number { return this.startedAt ? Math.min((this.deps.now() - this.startedAt) / 1000, this.opts.maxSeconds ?? RECORD_MAX_SECONDS) : 0; }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.deps.clearTimer(this.timer); this.deps.clearTimer(this.tick);
    if (this.rec && this.rec.state !== "inactive") { try { this.rec.stop(); return; } catch { /* fall through to finish */ } }
    this.finish();
  }

  /** Throws the recording away (retake): nothing is returned and the camera is released. */
  cancel(): void {
    this.stopped = true;
    this.deps.clearTimer(this.timer); this.deps.clearTimer(this.tick);
    if (this.rec) { this.rec.ondataavailable = null; this.rec.onstop = null; this.rec.onerror = null; if (this.rec.state !== "inactive") { try { this.rec.stop(); } catch { /* ignore */ } } }
    this.release();
    this.settle.reject(Object.assign(new Error("cancelled"), { failure: "cancelled" }));
  }

  private release() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; }

  private async finish(err?: Error) {
    const seconds = Math.max(1, Math.round(this.elapsed() || (this.deps.now() - this.startedAt) / 1000));
    this.deps.clearTimer(this.timer); this.deps.clearTimer(this.tick);
    this.release();
    if (err || this.chunks.length === 0) { this.settle.reject(err ?? new Error("failed")); return; }
    const mime = baseType(this.rec?.mimeType || this.chunks[0].type || "video/webm");
    let blob = new Blob(this.chunks, { type: mime });
    if (mime === "video/webm") {
      try { const fixed = fixWebmDuration(await blobBytes(blob), seconds * 1000); blob = new Blob([fixed as unknown as BlobPart], { type: mime }); } catch { /* keep the original */ }
    }
    this.settle.resolve({ blob, mime, seconds, withAudio: this.withAudio });
  }
}
