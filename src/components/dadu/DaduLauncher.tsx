"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { minaHidden, OPEN_MINA } from "@/components/ui/toolEvents";
import { useOverlapDodge } from "@/components/ui/useOverlapDodge";
import MinaFace from "./MinaFace";

/** The panel (avatar, chat, voice) loads only when someone calls Dadu: a click costs a request, an untouched page costs almost nothing.
 * A plain `import()` in the click handler (not `next/dynamic`) so the loader runtime is not added to every page's first-load JavaScript (tests/e2e/perf.spec.ts). */
type PanelProps = { page: string; onClose: () => void };

/** The floating button is for desktop; under 1024px it is hidden and the header tools button opens the same panel. */
export default function DaduLauncher({ label, short }: { label: string; short: string }) {
  const path = usePathname() ?? "/";
  const [Panel, setPanel] = useState<ComponentType<PanelProps> | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  // Nudges the button off whatever real page content — a heading, a card, the hero's own report button —
  // happens to land underneath its resting spot on this page, instead of sitting on top of it. Bounded to
  // under a third of the viewport so it still rests in the lower, thumb-reachable part of the screen. Ignores
  // both helpers' own chrome: QuickSettings reacts to Dadu (see floatingOverlap.ts), not the other way round,
  // so the two never end up chasing each other.
  const dodge = useOverlapDodge(btn, true, typeof window !== "undefined" ? Math.round(window.innerHeight * 0.3) : 220, "[data-dadu-chrome],[data-qs-chrome]", [path]);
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
        // `dodge` is a signed screen-Y shift (negative = up); negate it for `bottom`, where moving up means
        // *increasing* the offset from the viewport's bottom edge.
        style={{ bottom: `calc(var(--dadu-bottom) + ${-dodge}px)` }}
        className="fixed end-3 z-40 hidden lg:inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-white bg-civic px-4 text-white shadow-lg [--dadu-bottom:6.5rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic lg:[--dadu-bottom:1.5rem]"
      >
        <MinaFace />
        <span className="hidden sm:inline">{short}</span>
      </button>
      {Panel && <Panel page={path} onClose={() => { setPanel(null); (opener.current ?? btn.current)?.focus(); }} />}
    </>
  );
}
