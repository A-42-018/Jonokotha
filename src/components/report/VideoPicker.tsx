"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { fillNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { checkVideo, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, VIDEO_TYPES, type CheckedVideo } from "@/lib/video-client";
import type { RecordedVideo } from "@/lib/video-record";
import Button from "../ui/Button";
import Card from "../ui/Card";

// The recorder screen is loaded only when the person opens it; the shrink code only when they ask for it. Neither is in the first-load JavaScript of the page.
const VideoRecorder = dynamic(() => import("./VideoRecorder"), { ssr: false });

const noSubscribe = () => () => undefined;

/** The chosen video, shown so a person can see what will be sent. It is played from the phone itself; nothing is uploaded to show it. */
function ChosenPlayer({ file, label, aria }: { file: File; label: string; aria: string }) {
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = player.current;
    if (!el || typeof URL.createObjectURL !== "function") return;
    const u = URL.createObjectURL(file);
    el.src = u;
    return () => { el.removeAttribute("src"); el.load(); URL.revokeObjectURL(u); };
  }, [file]);
  return (
    <figure className="space-y-1">
      <video ref={player} controls playsInline preload="metadata" aria-label={aria} className="max-h-80 w-full rounded-xl bg-black object-contain" />
      <figcaption className="text-sm font-medium">{label}</figcaption>
    </figure>
  );
}

/** What this browser can do, read after the page is up (the server and the first paint say no, so they agree). */
const canRecord = () => typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
const canShrink = () => typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;

const EXT: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/3gpp": "3gp" };
const mbOf = (bytes: number) => Math.max(0.1, Math.round(bytes / 100_000) / 10);
/** Offered above this size. Kept equal to `SHRINK_OFFER_BYTES` in lib/video-shrink.ts (a unit test compares them) so that module is not loaded just to know. */
export const SHRINK_OFFER = 15_000_000;

/**
 * Video evidence beside the photo button (WP 17a, NT-V2). One video, checked on the phone for size, real type and length; it is sent only after the
 * report itself, and only when the person has ticked the consent line. It stays private to the person and the office until the office approves it.
 * NT-V2 adds: record in the page, and "make it smaller" for a big file (also the way to send one over the size limit). Each shows only when the browser can do it.
 */
export default function VideoPicker({ t, lang, video, consent, onVideo, onConsent }: {
  t: Dict; lang: Lang; video: CheckedVideo | null; consent: boolean; onVideo: (v: CheckedVideo | null) => void; onConsent: (v: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>("");
  const caps = { record: useSyncExternalStore(noSubscribe, canRecord, () => false), shrink: useSyncExternalStore(noSubscribe, canShrink, () => false) };
  const [recording, setRecording] = useState(false);
  /** A file that can be made smaller: `must` when it is over the size limit and cannot be sent as it is. */
  const [offer, setOffer] = useState<{ file: File; must: boolean } | null>(null);
  const [shrinking, setShrinking] = useState<number | null>(null);
  const [note, setNote] = useState("");
  /** The chosen video is a smaller copy made here; the consent area then says the original stays on the phone. */
  const [smaller, setSmaller] = useState(false);
  const stopShrink = useRef<AbortController | null>(null);
  const mb = MAX_VIDEO_BYTES / 1_000_000;

  useEffect(() => () => stopShrink.current?.abort(), []);

  const message = (p: "type" | "size" | "long" | "unreadable") => (p === "type" ? t.vdErrType : p === "size" ? fillNum(t.vdErrSize, { mb }, lang) : p === "long" ? fillNum(t.vdErrLong, { sec: MAX_VIDEO_SECONDS }, lang) : t.vdErrRead);

  async function accept(f: File, knownSeconds?: number) {
    setBusy(true); setProblem(""); setNote(""); setOffer(null);
    const r = await checkVideo(f, knownSeconds ? async () => knownSeconds : undefined);
    setBusy(false);
    if ("problem" in r) {
      if (r.problem === "size" && caps.shrink) { setOffer({ file: f, must: true }); return; }
      setProblem(message(r.problem));
      return;
    }
    setSmaller(false); onVideo(r.video); onConsent(false);
    if (caps.shrink && f.size > SHRINK_OFFER) setOffer({ file: f, must: false });
  }

  async function pick(files: FileList | null, from: HTMLInputElement | null = input.current) {
    const f = files?.[0];
    if (!f) return;
    await accept(f);
    if (from) from.value = "";
  }

  function recorded(r: RecordedVideo) {
    setRecording(false);
    void accept(new File([r.blob], `recording.${EXT[r.mime] ?? "mp4"}`, { type: r.mime }), r.seconds);
  }

  async function shrink() {
    if (!offer) return;
    const original = offer.file;
    const ctl = new AbortController(); stopShrink.current = ctl;
    setShrinking(0); setProblem(""); setNote("");
    try {
      const { shrinkVideo } = await import("@/lib/video-shrink");
      const out = await shrinkVideo(original, { withAudio: true, signal: ctl.signal, onProgress: (x) => setShrinking(Math.round(x * 100)) });
      setShrinking(null);
      // Smaller is the point: if it is not, keep the original when it can be sent as it is.
      if (out.blob.size >= original.size && original.size <= MAX_VIDEO_BYTES) { setOffer(null); setNote(t.vpShrinkBigger); return; }
      const f = new File([out.blob], `smaller.${EXT[out.mime] ?? "mp4"}`, { type: out.mime });
      setNote(fillNum(t.vpShrinkDone, { from: mbOf(original.size), to: mbOf(f.size) }, lang));
      const r = await checkVideo(f, async () => out.seconds);
      if ("problem" in r) { setOffer(r.problem === "size" ? { file: f, must: true } : null); if (r.problem !== "size") setProblem(message(r.problem)); return; }
      setOffer(null); setSmaller(true); onVideo(r.video); onConsent(false);
    } catch (e) {
      setShrinking(null);
      const why = (e as { failure?: string }).failure;
      if (why === "cancelled") return;
      setProblem(why === "stalled" ? t.vpShrinkStalled : why === "unsupported" ? t.vpShrinkNo : t.vpShrinkFail);
    } finally { stopShrink.current = null; }
  }

  return (
    <Card as="div" className="space-y-3">
      <h3 className="jk-h3">{t.vdTitle}</h3>
      <p className="text-sm text-muted">{t.vdLead}</p>
      <p className="text-sm text-muted">{fillNum(t.vdLimits, { sec: MAX_VIDEO_SECONDS, mb }, lang)}</p>
      <input ref={input} type="file" accept={VIDEO_TYPES.join(",")} hidden onChange={(e) => void pick(e.target.files)} />
      {/* The phone's own camera app: the way in when this browser cannot record in the page or the camera was refused. */}
      <input ref={camera} type="file" accept="video/*" capture="environment" hidden onChange={(e) => void pick(e.target.files, camera.current)} />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={<span aria-hidden>🎥</span>} loading={busy} onClick={() => input.current?.click()}>{video ? t.vdChange : t.vdAdd}</Button>
        {!caps.record && <Button variant="secondary" icon={<span aria-hidden>📷</span>} onClick={() => camera.current?.click()}>{t.vpCamera}</Button>}
        {caps.record && !recording && <Button variant="secondary" icon={<span aria-hidden>⏺</span>} onClick={() => { setRecording(true); setProblem(""); }}>{t.vpRecord}</Button>}
        {video && <Button variant="ghost" onClick={() => { onVideo(null); onConsent(false); setOffer(null); setNote(""); setSmaller(false); }}>{t.vdRemove}</Button>}
      </div>
      {recording && <VideoRecorder t={t} lang={lang} onDone={recorded} onClose={() => setRecording(false)} onFallback={() => camera.current?.click()} />}
      <div aria-live="polite">{problem && <p role="alert" className="text-sm text-danger">{problem}</p>}{note && <p className="text-sm text-muted">{note}</p>}</div>
      {offer && (
        <div className="space-y-2 rounded-xl border border-line/40 bg-white p-3">
          <p className="text-sm">{offer.must ? fillNum(t.vpShrinkMust, { max: mb }, lang) : fillNum(t.vpShrinkOffer, { mb: mbOf(offer.file.size) }, lang)}</p>
          {shrinking === null ? (
            <>
              <p className="text-sm text-muted">{t.vpShrinkNote}</p>
              <Button variant="secondary" onClick={() => void shrink()}>{t.vpShrink}</Button>
            </>
          ) : (
            <>
              <p className="text-sm" role="status">{fillNum(t.vpShrinking, { pct: shrinking }, lang)}</p>
              <progress className="w-full" max={100} value={shrinking} aria-label={fillNum(t.vpShrinking, { pct: shrinking }, lang)} />
              <Button variant="ghost" onClick={() => stopShrink.current?.abort()}>{t.vpShrinkStop}</Button>
            </>
          )}
        </div>
      )}
      {video && (
        <div className="space-y-2">
          <ChosenPlayer file={video.file} label={t.vdPlayer} aria={t.vdPlayerAria} />
          <p className="text-sm">{fillNum(t.vdChosen, { sec: video.seconds, mb: mbOf(video.file.size) }, lang)}</p>
          <label className="flex min-h-11 items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 size-5" checked={consent} onChange={(e) => onConsent(e.target.checked)} />
            <span>{t.vdConsent}</span>
          </label>
          {smaller && <p className="text-sm text-muted">{t.vpSmallerCopy}</p>}
          <p className="text-sm text-muted">{t.vdVisibility}</p>
          <p className="text-sm text-muted">{t.vdRetention}</p>
        </div>
      )}
    </Card>
  );
}
