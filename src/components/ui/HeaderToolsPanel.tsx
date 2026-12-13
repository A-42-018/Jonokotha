"use client";
import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import MinaFace from "@/components/dadu/MinaFace";
import { getRecognizer } from "@/lib/speech";
import { focusRing } from "./cx";
import QuickSettingsControls from "./QuickSettingsControls";
import { OPEN_MINA, OPEN_VOICE } from "./toolEvents";
import { useT } from "./useT";

export type HeaderToolsProps = { id: string; mina: boolean; voice: boolean; opener: RefObject<HTMLButtonElement | null>; close: () => void };
const never = () => () => {};

/** What the header tools button opens: ask Mina, speak to navigate, text size and colours. */
export default function HeaderToolsPanel({ id, mina, voice, opener, close }: HeaderToolsProps) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const canListen = useSyncExternalStore(never, () => getRecognizer() !== null, () => true);
  useEffect(() => { box.current?.querySelector<HTMLElement>("button:not([disabled]), a")?.focus(); }, []);

  const call = (event: string) => {
    close();
    opener.current?.focus();
    window.dispatchEvent(new CustomEvent(event, { detail: opener.current }));
  };
  const row = `flex min-h-12 w-full items-center gap-3 rounded-xl border border-line/40 px-3 text-start font-semibold text-foreground hover:border-civic ${focusRing}`;

  return (
    <div ref={box} id={id} role="dialog" aria-label={t.qsTools}
      className="jk-card jk-qs-panel absolute end-2 top-full z-50 mt-1 max-h-[calc(100dvh-5rem)] w-[min(20rem,calc(100vw-1rem))] space-y-3 overflow-y-auto overscroll-contain rounded-2xl! p-4 text-base text-foreground">
      {mina && (
        <button type="button" className={row} onClick={() => call(OPEN_MINA)}><MinaFace />{t.ddLaunch}</button>
      )}
      {voice && (
        <button type="button" className={row} onClick={() => call(OPEN_VOICE)}>
          <svg viewBox="0 0 24 24" className="size-[1.625rem] shrink-0 text-civic" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {canListen ? <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></> : <path d="M4 11 20 4l-7 16-2-7-7-2Z" />}
          </svg>
          {canListen ? t.vnLaunch : t.vnLaunchType}
        </button>
      )}
      <QuickSettingsControls onNavigate={close} />
    </div>
  );
}
