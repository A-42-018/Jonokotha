"use client";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from "react";
import { OPEN_VOICE } from "@/components/ui/toolEvents";
import { useT } from "@/components/ui/useT";
import { getRecognizer } from "@/lib/speech";

type PanelProps = { signedIn: boolean; onClose: () => void };
const never = () => () => {};

/**
 * The one microphone button (voice navigation), on every page. It only opens the panel: nothing listens until a person presses it (or Alt+Shift+V).
 * The panel (rules and speech) loads on the first press, as Dadu's does, so an untouched page carries only this button.
 * The floating button is for desktop (under 1024px the header tools button opens the panel). It sits where Dadu's button would be, above him when he is there,
 * and on the report form above the form's bottom band.
 */
export default function VoiceNavButton({ signedIn }: { signedIn: boolean }) {
  const t = useT();
  const path = usePathname() ?? "/";
  const [Panel, setPanel] = useState<ComponentType<PanelProps> | null>(null);
  const [openOn, setOpenOn] = useState<string | null>(null);   // a page change closes the panel, so the microphone never stays on behind a new page
  const canListen = useSyncExternalStore(never, () => getRecognizer() !== null, () => true);
  const btn = useRef<HTMLButtonElement>(null);
  const open = openOn === path && !!Panel;

  const show = useCallback(() => { void import("./VoiceNavPanel").then((m) => { setPanel(() => m.default); setOpenOn(path); }); }, [path]);
  const opener = useRef<HTMLElement | null>(null);   // the header tools button, when the panel was opened from there
  const close = useCallback(() => { setOpenOn(null); (opener.current ?? btn.current)?.focus(); }, []);
  useEffect(() => {
    const call = (e: Event) => { opener.current = (e as CustomEvent<HTMLElement | null>).detail; show(); };
    window.addEventListener(OPEN_VOICE, call);
    return () => window.removeEventListener(OPEN_VOICE, call);
  }, [show]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyV" && !e.repeat) { e.preventDefault(); show(); } };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [show]);

  const label = canListen ? t.vnLaunch : t.vnLaunchType;
  return (
    <div className="print:hidden">
      <button ref={btn} data-voice-launcher type="button" aria-label={label} title={label} aria-expanded={open} aria-haspopup="dialog" aria-keyshortcuts="Alt+Shift+V" onClick={() => { opener.current = null; if (open) close(); else show(); }}
        className="fixed bottom-[6.5rem] end-3 z-30 hidden lg:inline-flex size-12 items-center justify-center rounded-full border-2 border-white bg-brand-deep text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic lg:bottom-6 lg:[body:has([data-dadu-launcher])_&]:bottom-20 [body:has(.jk-report-foot)_&]:bottom-[7rem] lg:[body:has(.jk-report-foot)_&]:[body:has([data-dadu-launcher])_&]:bottom-[11rem]">
        <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {canListen ? <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></> : <path d="M4 11 20 4l-7 16-2-7-7-2Z" />}
        </svg>
      </button>
      {open && <Panel signedIn={signedIn} onClose={close} />}
    </div>
  );
}
