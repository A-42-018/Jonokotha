"use client";
import { useRef, useState } from "react";
import { api } from "@/lib/api-client";
import { TUS_CHUNK, tusUpload, TusError } from "@/lib/tus-lite";
import { browserRecorderDeps, chooseRecordType, estimateRecordBytes, RECORD_TYPES_NO_AUDIO, RECORD_TYPES_WITH_AUDIO, RecordSession } from "@/lib/video-record";
import { shrinkVideo } from "@/lib/video-shrink";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * The NT-V2 spikes as buttons, to be run by a person on a real phone (docs/video.md). Each button writes a block of plain JSON that is copied into the phone matrix.
 * NOTHING here has been run on a device by the developer who wrote it: every result is empty until someone presses the button on the phone in question.
 */
type Row = Record<string, unknown>;
const stamp = () => new Date().toISOString();

export default function VideoSpike() {
  const [out, setOut] = useState<Row[]>([]);
  const [busy, setBusy] = useState("");
  const [ref, setRef] = useState("");
  const [mb, setMb] = useState(3);
  const file = useRef<HTMLInputElement>(null);
  const add = (r: Row) => setOut((o) => [{ at: stamp(), ...r }, ...o]);

  /** Spike 2: what this browser can record, and how many bytes a short recording really makes. */
  async function support() {
    setBusy("support");
    const sup = (t: string) => { try { return typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t); } catch { return false; } };
    add({
      spike: "2-support", userAgent: navigator.userAgent, mediaRecorder: typeof MediaRecorder !== "undefined", getUserMedia: !!navigator.mediaDevices?.getUserMedia,
      canvasCaptureStream: typeof HTMLCanvasElement !== "undefined" && "captureStream" in HTMLCanvasElement.prototype, webCodecs: typeof (globalThis as { VideoEncoder?: unknown }).VideoEncoder !== "undefined",
      wakeLock: "wakeLock" in navigator, indexedDB: typeof indexedDB !== "undefined", storageEstimate: await navigator.storage?.estimate?.().catch(() => null),
      types: Object.fromEntries([...RECORD_TYPES_WITH_AUDIO, ...RECORD_TYPES_NO_AUDIO].map((t) => [t, sup(t)])),
      chosenWithAudio: chooseRecordType(sup, true), chosenNoAudio: chooseRecordType(sup, false),
    });
    setBusy("");
  }
  async function record(withAudio: boolean) {
    setBusy("record");
    const deps = browserRecorderDeps();
    if (!deps) { add({ spike: "2-record", error: "this browser cannot record" }); setBusy(""); return; }
    const s = new RecordSession(deps, withAudio, { maxSeconds: 10 });
    try {
      await s.start();
      const r = await s.done;
      add({ spike: "2-record", withAudio, mime: r.mime, seconds: r.seconds, bytes: r.blob.size, mbPerMinute: Math.round((r.blob.size / r.seconds) * 60 / 100_000) / 10, estimateMbPerMinute: Math.round(estimateRecordBytes(60, withAudio) / 100_000) / 10 });
    } catch (e) { add({ spike: "2-record", withAudio, error: (e as { failure?: string }).failure ?? String(e) }); }
    setBusy("");
  }

  /** Spike 3: how long the canvas re-encode takes for a chosen video on this phone. */
  async function shrink(f: File | undefined) {
    if (!f) return;
    setBusy("shrink");
    const t0 = performance.now(); let stalls = 0, last = 0, lastAt = t0;
    try {
      const r = await shrinkVideo(f, { withAudio: true, onProgress: (x) => { const n = performance.now(); if (x === last && n - lastAt > 3000) stalls++; if (x !== last) { last = x; lastAt = n; } } });
      const wall = (performance.now() - t0) / 1000;
      add({ spike: "3-shrink", sourceMb: Math.round(f.size / 100_000) / 10, resultMb: Math.round(r.blob.size / 100_000) / 10, videoSeconds: r.seconds, wallSeconds: Math.round(wall), wallPerVideoSecond: Math.round((wall / r.seconds) * 100) / 100, mime: r.mime, stallsOver3s: stalls });
    } catch (e) { add({ spike: "3-shrink", error: (e as { failure?: string }).failure ?? String(e) }); }
    setBusy(""); if (file.current) file.current.value = "";
  }

  /** Spikes 1 and 4: resumable upload with the person's own session on the hosted project, a cut in the middle, the resume, and the size the project accepts. */
  async function tus() {
    if (!ref.trim()) { add({ spike: "1-tus", error: "enter the reference of one of your own reports first" }); return; }
    setBusy("tus");
    const base = `/issues/${encodeURIComponent(ref.trim())}/video`;
    let slotId = "";
    try {
      const slot = (await api<{ id: string; upload: { path: string } }>(base, { body: { mime_type: "video/mp4", bytes: 2000, duration_seconds: 1 } })).data;
      slotId = slot.id;
      const token = (await supabaseBrowser().auth.getSession()).data.session?.access_token;
      if (!token) throw new Error("no session token in the browser (cookie not readable by script?)");
      const root = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, "");
      const key = `spike:${slot.id}`;
      const mem = new Map<string, string>();
      const store = { get: (k: string) => mem.get(k) ?? null, set: (k: string, v: string) => void mem.set(k, v), del: (k: string) => void mem.delete(k) };
      const blob = new Blob([new Uint8Array(Math.round(mb * 1024 * 1024))]);
      const common = { endpoint: `${root}/storage/v1/upload/resumable`, headers: { authorization: `Bearer ${token}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, "x-upsert": "false" }, metadata: { bucketName: "issue-video", objectName: slot.upload.path, contentType: "video/mp4", cacheControl: "3600" }, store, key, retryDelays: [] as number[] };
      const t0 = performance.now(); const ctl = new AbortController();
      let cut: string = "none";
      try { await tusUpload(blob, { ...common, signal: ctl.signal, onProgress: (sent) => { if (blob.size > TUS_CHUNK && sent >= TUS_CHUNK && !ctl.signal.aborted) ctl.abort(); } }); }
      catch (e) { cut = e instanceof TusError ? `${e.kind}:${e.status}` : String(e); }
      const firstMs = Math.round(performance.now() - t0);
      const t1 = performance.now();
      const resumed = await tusUpload(blob, common).then((r) => ({ ok: true, resumed: r.resumed })).catch((e) => ({ ok: false, error: e instanceof TusError ? `${e.kind}:${e.status}` : String(e) }));
      add({ spike: "1-tus", sizeMb: mb, firstTry: cut, firstTryMs: firstMs, secondTry: resumed, secondTryMs: Math.round(performance.now() - t1), note: "Spike 4: if sizeMb is above the project limit and the upload is refused, the limit is lower than 50 MB." });
    } catch (e) { add({ spike: "1-tus", error: e instanceof Error ? e.message : String(e), status: (e as { status?: number }).status }); }
    if (slotId) await api<unknown>(`${base}/${encodeURIComponent(slotId)}`, { method: "DELETE" }).catch(() => undefined);
    setBusy("");
  }

  const btn = "min-h-11 rounded-lg border border-line px-3 py-2 text-sm";
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <h1 className="jk-h1">Video spikes (NT-V2)</h1>
      <p className="text-sm">Run each on the phone you are testing, then copy the result into the phone matrix in docs/video.md. Nothing has been run on a device yet.</p>
      <section className="space-y-2"><h2 className="font-bold">Spike 2: recording support</h2>
        <div className="flex flex-wrap gap-2">
          <button className={btn} disabled={!!busy} onClick={() => void support()}>List what this browser supports</button>
          <button className={btn} disabled={!!busy} onClick={() => void record(false)}>Record 10 s, no sound</button>
          <button className={btn} disabled={!!busy} onClick={() => void record(true)}>Record 10 s, with sound</button>
        </div></section>
      <section className="space-y-2"><h2 className="font-bold">Spike 3: re-encode speed</h2>
        <input ref={file} type="file" accept="video/*" disabled={!!busy} onChange={(e) => void shrink(e.target.files?.[0])} /></section>
      <section className="space-y-2"><h2 className="font-bold">Spikes 1 and 4: resumable upload and the size limit</h2>
        <p className="text-sm">Sign in first. Use the reference of one of your own reports. It makes a video slot, sends zero-filled bytes with your own session, cuts after the first 6 MB chunk, resumes, then cancels the slot.</p>
        <label className="block text-sm">Report reference <input className="ms-2 rounded border border-line px-2 py-1" value={ref} onChange={(e) => setRef(e.target.value)} /></label>
        <label className="block text-sm">Size in MB <input type="number" min={1} max={200} className="ms-2 w-24 rounded border border-line px-2 py-1" value={mb} onChange={(e) => setMb(Number(e.target.value) || 1)} /></label>
        <button className={btn} disabled={!!busy} onClick={() => void tus()}>Run the resumable upload</button></section>
      {busy && <p role="status">Running: {busy}…</p>}
      <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-black/5 p-3 text-xs" aria-label="results">{out.length ? JSON.stringify(out, null, 2) : "No results yet."}</pre>
    </div>
  );
}
