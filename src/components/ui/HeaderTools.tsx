"use client";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ComponentType } from "react";
import MinaFace from "@/components/dadu/MinaFace";
import { DADU } from "@/lib/flags-dadu";
import { cx, ringOnDark } from "./cx";
import { minaHidden } from "./toolEvents";
import { useT } from "./useT";
import type { HeaderToolsProps } from "./HeaderToolsPanel";

export type DemoTools = { gallery: string; exit: string };

/**
 * Phones and tablets (under 1024px): the one header button for everything that floats on desktop (Mina, voice navigation, quick settings),
 * so that nothing ever sits on top of the page. The panel loads on the first press.
 */
export default function HeaderTools({ voice, demo }: { voice: boolean; demo: DemoTools | null }) {
  const t = useT();
  const id = useId();
  const path = usePathname() ?? "/";
  const [Panel, setPanel] = useState<ComponentType<HeaderToolsProps> | null>(null);
  const [openOn, setOpenOn] = useState<string | null>(null);   // a page change closes the panel
  const open = openOn === path && !!Panel;
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const mina = DADU.on && !minaHidden(path);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpenOn(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpenOn(null); btn.current?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const toggle = () => {
    if (open) setOpenOn(null);
    else void import("./HeaderToolsPanel").then((m) => { setPanel(() => m.default); setOpenOn(path); });
  };

  return (
    <div ref={box} className="lg:hidden print:hidden">
      <button ref={btn} data-header-tools type="button" aria-label={t.qsTools} title={t.qsTools} aria-expanded={open} aria-controls={id} aria-haspopup="dialog" onClick={toggle}
        className={cx("inline-flex size-11 items-center justify-center rounded-lg text-white hover:bg-white/10", ringOnDark)}>
        {mina ? <MinaFace /> : <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.5" /><circle cx="8" cy="17" r="2.5" /></svg>}
      </button>
      {open && <Panel id={id} mina={mina} voice={voice} demo={demo} opener={btn} close={() => setOpenOn(null)} />}
    </div>
  );
}
