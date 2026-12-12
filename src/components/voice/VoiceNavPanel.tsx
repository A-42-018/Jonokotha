"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSpeech } from "@/components/report/useSpeech";
import Button, { buttonClass } from "@/components/ui/Button";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { country } from "@/lib/country";
import { getRecognizer } from "@/lib/speech";
import { hrefFor, liveVoiceFlags, MAX_HEARD, parseCommand, type VoiceAction } from "@/lib/voice/commands";

/** Set once the person has read the privacy line and pressed the button under it. Only this yes is kept, never what was said. */
export const NOTICE_KEY = "jonokotha:voice-nav:notice";
export const DELAY_MS = 2000;
export const MAX_LISTEN_MS = 10_000;
type Doable = Exclude<VoiceAction, { kind: "refused" } | { kind: "none" }>;

const seen = () => { try { return localStorage.getItem(NOTICE_KEY) === "1"; } catch { return false; } };
const remember = () => { try { localStorage.setItem(NOTICE_KEY, "1"); } catch { /* private mode: the line is shown again next time */ } };

/** Listens (or takes typed words), says what was heard and what will happen, waits two seconds for a cancel, then does it. The words stay on this device. */
export default function VoiceNavPanel({ signedIn, onClose }: { signedIn: boolean; onClose: () => void }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [supported] = useState(() => getRecognizer() !== null);
  const [agreed, setAgreed] = useState(seen);
  const [heard, setHeard] = useState("");
  const [pending, setPending] = useState<Doable | null>(null);
  const [message, setMessage] = useState("");
  const [typed, setTyped] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const taken = useRef(false);   // one command per press: later phrases of the same recording are ignored
  const box = useRef<HTMLDivElement>(null);
  const cancelBtn = useRef<HTMLButtonElement>(null);

  const clear = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = null; }, []);

  const perform = useCallback((a: Doable) => {
    clear();
    onClose();
    if (a.kind === "open") router.push(hrefFor(a.page, signedIn));
    else if (a.kind === "back") router.back();
    else {
      const behavior: ScrollBehavior = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      if (a.to === "top") window.scrollTo({ top: 0, behavior });
      else window.scrollBy({ top: (a.to === "down" ? 0.8 : -0.8) * window.innerHeight, behavior });
    }
  }, [clear, onClose, router, signedIn]);

  const take = useCallback((words: string) => {
    const said = words.trim();
    if (!said || !alive.current) return;
    clear();
    setHeard(said.slice(0, MAX_HEARD));
    setTyped("");
    const a = parseCommand(said, liveVoiceFlags());
    setPending(null);
    if (a.kind === "none") setMessage(t.vnNone);
    else if (a.kind === "refused") setMessage(t.vnRefused);
    else if (a.kind === "back" && window.history.length <= 1) setMessage(t.vnNoEarlier);
    else {
      setMessage("");
      setPending(a);
      timer.current = setTimeout(() => perform(a), DELAY_MS);
    }
  }, [clear, perform, t]);

  const stopMic = useRef<() => void>(() => {});
  const speech = useSpeech(country().speechLocale[lang], (text) => {
    if (taken.current) return;
    taken.current = true;
    stopMic.current();
    take(text);
  });
  const { start, stop, listening } = speech;
  useEffect(() => { stopMic.current = stop; }, [stop]);

  const listen = useCallback(() => {
    clear();
    setPending(null); setHeard(""); setMessage("");
    taken.current = false;
    start();
  }, [clear, start]);

  // The press on the floating button is the request to talk. Before the first time, the privacy line and its button come first.
  useEffect(() => {
    alive.current = true;
    box.current?.focus();
    const go = supported && seen() ? setTimeout(listen, 0) : null;
    return () => { alive.current = false; if (go) clearTimeout(go); clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the panel opens: a language change must not start the microphone by itself
  }, []);

  // Never in the background: a time limit, and stop when the tab is hidden.
  useEffect(() => {
    if (!listening) return;
    const limit = setTimeout(stop, MAX_LISTEN_MS);
    const hidden = () => { if (document.visibilityState === "hidden") { taken.current = true; stop(); } };
    document.addEventListener("visibilitychange", hidden);
    return () => { clearTimeout(limit); document.removeEventListener("visibilitychange", hidden); };
  }, [listening, stop]);

  const cancel = useCallback(() => { clear(); setPending(null); setMessage(t.vnCancelled); box.current?.focus(); }, [clear, t]);
  useEffect(() => { if (pending) cancelBtn.current?.focus(); }, [pending]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key !== "Escape") return; if (pending) cancel(); else onClose(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [pending, cancel, onClose]);

  const gate = supported && !agreed;
  const problem = speech.problem === "denied" ? t.vnDenied : speech.problem === "network" ? t.vnNetwork : speech.problem === "silence" ? t.vnSilence : speech.problem ? t.vnFailed : "";
  const typing = !supported || (!!speech.problem && speech.problem !== "silence");
  const will = !pending ? "" : pending.kind === "open" ? t.vnOpening.replace("{where}", pending.page.label[lang]) : pending.kind === "back" ? t.vnBack : pending.to === "down" ? t.vnDown : pending.to === "up" ? t.vnUp : t.vnTop;

  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-labelledby="voice-nav-title" data-voice-panel
      className="jk-card fixed inset-x-3 bottom-[6.5rem] z-50 max-h-[calc(100dvh-8rem)] overflow-y-auto border border-line/40 p-4 outline-none sm:start-auto sm:w-80 lg:bottom-6">
      <div className="flex items-start justify-between gap-2">
        <h2 id="voice-nav-title" className="text-lg font-semibold text-foreground">{t.vnTitle}</h2>
        <Button variant="ghost" type="button" onClick={onClose} aria-label={t.vnClose}><span aria-hidden>✕</span></Button>
      </div>

      {gate ? (
        <div className="space-y-3">
          <p className="text-sm text-foreground">{t.vnPrivacy}</p>
          <Button type="button" onClick={() => { remember(); setAgreed(true); listen(); }}>{t.vnAllow}</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {supported && (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant={listening ? "danger" : "secondary"} aria-pressed={listening} onClick={() => (listening ? stop() : listen())}>{listening ? t.vnStop : t.vnSpeak}</Button>
              {listening && <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground"><span aria-hidden className="size-3 rounded-full bg-danger motion-safe:animate-pulse" />{t.vnListening}</span>}
            </div>
          )}
          <div role="status" aria-live="polite" className="space-y-1 text-foreground">
            {listening && <><span className="sr-only">{t.vnListening}</span>{speech.interim && <p className="text-muted">{speech.interim}</p>}</>}
            {heard && <p className="break-words text-sm text-muted">{t.vnHeard.replace("{text}", () => heard)}</p>}
            {will && <p className="font-semibold">{will}</p>}
            {message && <p>{message}</p>}
            {!supported ? <p className="text-sm">{t.vnUnsupported}</p> : !listening && problem && <p className="text-sm">{problem}</p>}
          </div>
          {pending && (
            <div className="flex gap-2">
              <button ref={cancelBtn} type="button" className={buttonClass({ variant: "secondary" })} onClick={cancel}>{t.vnCancel}</button>
              <Button type="button" onClick={() => perform(pending)}>{t.vnNow}</Button>
            </div>
          )}
          {typing && (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); take(typed); }}>
              <label className="min-w-0 grow"><span className="sr-only">{t.vnType}</span>
                <input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={MAX_HEARD} placeholder={t.vnType} autoComplete="off" className="min-h-11 w-full rounded-xl border border-slate-400 px-3 focus-visible:outline-2 focus-visible:outline-civic" />
              </label>
              <Button type="submit" disabled={!typed.trim()}>{t.vnGo}</Button>
            </form>
          )}
          <p className="text-xs text-muted">{t.vnExamples}</p>
        </div>
      )}
    </div>
  );
}
