"use client";
import { useEffect, useRef, useState } from "react";
import { fillNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { browserRecorderDeps, estimateRecordBytes, RECORD_MAX_SECONDS, RecordSession, type RecordedVideo, type RecordFailure } from "@/lib/video-record";
import Button from "../ui/Button";

/**
 * Records a short video inside the page (NT-V2). The picture is small (480p, 24 frames a second) so a minute is about 5 MB. Sound is off unless the person ticks it.
 * The camera is released when recording stops, when the person leaves, and when the page is closed. If the browser cannot record or the camera is refused, the
 * message points to the phone's own camera app (the ordinary file picker stays on the page). NOT tried on a real phone: docs/video.md, spike 2.
 */
export default function VideoRecorder({ t, lang, onDone, onClose, onFallback }: { t: Dict; lang: Lang; onDone: (r: RecordedVideo) => void; onClose: () => void; onFallback?: () => void }) {
  const [sound, setSound] = useState(false);
  const [phase, setPhase] = useState<"idle" | "opening" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const [failure, setFailure] = useState<RecordFailure | null>(null);
  const session = useRef<RecordSession | null>(null);
  const preview = useRef<HTMLVideoElement>(null);
  const alive = useRef(true);
  const wake = useRef<{ release(): Promise<void> } | null>(null);

  useEffect(() => { alive.current = true; return () => { alive.current = false; session.current?.cancel(); session.current = null; void wake.current?.release().catch(() => undefined); wake.current = null; }; }, []);
  useEffect(() => { if (phase === "recording" && preview.current && session.current?.preview) preview.current.srcObject = session.current.preview; }, [phase]);

  async function start() {
    const deps = browserRecorderDeps();
    if (!deps) { setFailure("unsupported"); return; }
    setFailure(null); setSeconds(0); setPhase("opening");
    const s = new RecordSession(deps, sound, { onTick: (n) => { if (alive.current) setSeconds(n); } });
    session.current = s;
    try { await s.start(); } catch (e) {
      session.current = null;
      if (alive.current) { setFailure((e as { failure?: RecordFailure }).failure ?? "failed"); setPhase("idle"); }
      return;
    }
    if (!alive.current) { s.cancel(); return; }
    setPhase("recording");
    // Keep the screen on while recording (where the browser allows it); a dimmed screen can pause the camera on some phones.
    try { wake.current = (await (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen")) ?? null; } catch { wake.current = null; }
    s.done.then((r) => { void wake.current?.release().catch(() => undefined); wake.current = null; if (alive.current) { session.current = null; setPhase("idle"); onDone(r); } }).catch((e: { failure?: string }) => {
      if (!alive.current || e?.failure === "cancelled") return;
      session.current = null; setFailure("failed"); setPhase("idle");
    });
  }
  const stop = () => session.current?.stop();
  const close = () => { session.current?.cancel(); session.current = null; onClose(); };

  const why = failure === "denied" ? t.vpDenied : failure === "no_camera" ? t.vpNoCamera : failure === "busy" ? t.vpBusy : failure ? t.vpRecFailed : "";
  const mb = Math.round(estimateRecordBytes(60, sound) / 100_000) / 10;

  return (
    <div className="space-y-3 rounded-xl border border-line/40 bg-white p-3">
      <p className="text-sm text-muted">{t.vpRecordLead}</p>
      {phase === "idle" && (
        <>
          <label className="flex min-h-11 items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 size-5" checked={sound} onChange={(e) => setSound(e.target.checked)} />
            <span>{t.vpWithSound}</span>
          </label>
          {sound && <p className="text-sm text-muted">{t.vpSoundNote}</p>}
          <p className="text-sm text-muted">{fillNum(t.vpEstimate, { mb }, lang)} {fillNum(t.vpMaxLen, { sec: RECORD_MAX_SECONDS }, lang)}</p>
        </>
      )}
      {phase === "opening" && <p className="text-sm" role="status">{t.vpOpening}</p>}
      {phase === "recording" && (
        <>
          <video ref={preview} autoPlay muted playsInline aria-label={t.vpPreviewLabel} className="w-full rounded-lg bg-black" />
          <p className="text-sm font-medium" role="timer">{fillNum(t.vpRecording, { sec: Math.floor(seconds) }, lang)} · {fillNum(t.vpRemaining, { sec: Math.max(0, Math.ceil(RECORD_MAX_SECONDS - seconds)) }, lang)}</p>
        </>
      )}
      <div aria-live="polite">{why && <p role="alert" className="text-sm text-danger">{why}</p>}</div>
      <div className="flex flex-wrap gap-2">
        {phase === "idle" && <Button variant="primary" onClick={() => void start()}>{failure ? t.vpRetake : t.vpStart}</Button>}
        {phase === "recording" && <Button variant="primary" onClick={stop}>{t.vpStop}</Button>}
        {failure && onFallback && <Button variant="secondary" onClick={() => { close(); onFallback(); }}>{t.vpCamera}</Button>}
        <Button variant="ghost" onClick={close}>{t.vpCancel}</Button>
      </div>
    </div>
  );
}
