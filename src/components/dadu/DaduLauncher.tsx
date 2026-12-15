"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { minaHidden, OPEN_MINA } from "@/components/ui/toolEvents";
import MinaFace from "./MinaFace";

/** The panel (avatar, chat, voice) loads only when someone calls Dadu: a click costs a request, an untouched page costs almost nothing.
 * A plain `import()` in the click handler (not `next/dynamic`) so the loader runtime is not added to every page's first-load JavaScript (tests/e2e/perf.spec.ts). */
type PanelProps = { page: string; onClose: () => void };

/** The floating button is for desktop; under 1024px it is hidden and the header tools button opens the same panel. On the report form it sits above the form's bottom band. */
export default function DaduLauncher({ label, short }: { label: string; short: string }) {
  const path = usePathname() ?? "/";
  const [Panel, setPanel] = useState<ComponentType<PanelProps> | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  // The button rests at a fixed spot (it used to be nudged off page content on every scroll frame, which made it jitter; the nudge is gone, and so is its code).
  const opener = useRef<HTMLElement | null>(null);
  const show = () => void import("./DaduPanel").then((m) => setPanel(() => m.default));
  useEffect(() => {
    const call = (e: Event) => { opener.current = (e as CustomEvent<HTMLElement | null>).detail; show(); };
    window.addEventListener(OPEN_MINA, call);
    return () => window.removeEventListener(OPEN_MINA, call);
  }, []);
  if (minaHidden(path)) return null;
  return (
    <>
      <button
        ref={btn}
        data-dadu-launcher
        data-dadu-chrome
        type="button"
        aria-label={`${short}: ${label}`}
        aria-expanded={!!Panel}
        aria-haspopup="dialog"
        onClick={() => { opener.current = null; show(); }}
        style={{ bottom: "var(--dadu-bottom)" }}
        className="fixed end-3 z-40 hidden lg:inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-white bg-civic px-4 text-white shadow-lg [--dadu-bottom:6.5rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic lg:[--dadu-bottom:1.5rem] lg:[body:has(.jk-report-foot)_&]:[--dadu-bottom:7rem]"
      >
        <MinaFace />
        <span className="hidden sm:inline">{short}</span>
      </button>
      {Panel && <Panel page={path} onClose={() => { setPanel(null); (opener.current ?? btn.current)?.focus(); }} />}
    </>
  );
}
