"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useLocalValue } from "./useLocalValue";
import { useOverlapDodge } from "./useOverlapDodge";
import { useTheme } from "./useTheme";
import { useT } from "./useT";
import { cleanContrast, cleanTextSize, CONTRAST_KEY, larger, smaller, TEXT_SIZE_KEY, type Contrast, type TextSize } from "@/lib/a11y-prefs";
import { FLAGS } from "@/lib/flags-more";
import { cleanTheme, THEMES } from "@/lib/theme";

const POS_KEY = "jk-qs-y";
// Clear of the home hero's report bar above and the Dadu helper button below on every phone height we test (360-414 wide, 800-896 tall).
const INITIAL_POS = 73;
// The Dadu helper button reserves its own 6.5rem + its ~3rem height from the viewport bottom; below this many dvh (landscape
// phones, short tablets) a plain "${pos}%" top would put this tab's default or dragged-low position on top of Dadu instead of
// above it, since the two are not aware of each other. Capping how low this tab's centre can go keeps a gap between them.
const MAX_TOP = "calc(100dvh - 12.5rem)";
const INITIAL_SIZE: TextSize = "normal";
const INITIAL_CONTRAST: Contrast = "normal";
// The panel is centred on the tab but must stay whole below the header (4.5rem): on a short window it is limited to the free height
// and scrolls inside, instead of sliding up behind the header.
const PANEL_H = "min(29rem, calc(100dvh - 5.5rem))";
const clampPos = (v: number) => Math.min(86, Math.max(14, v));

/**
 * Quick settings: a small tab on the right edge of every page that opens text size, contrast and page colours without leaving the page.
 * People can drag the tab up or down (or move it with the arrow keys), and it remembers where it was, on this device only. The choices are
 * the same device-local ones as Settings (AccessToolbar and ThemeApplier apply them), so nothing reaches an account.
 * Animations (slide-in, gear turn, panel unfold) live in globals.css (.jk-qs-*) and stop for people who ask for less motion.
 */
export default function QuickSettings() {
  const t = useT();
  const panelId = useId();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [rawPos, setPos] = useLocalValue<number>(POS_KEY, INITIAL_POS);
  const [drag, setDrag] = useState<number | null>(null);
  const pos = drag ?? clampPos(Number(rawPos) || INITIAL_POS);
  const [rawSize, setSize] = useLocalValue<TextSize>(TEXT_SIZE_KEY, INITIAL_SIZE);
  const [rawContrast, setContrast] = useLocalValue<Contrast>(CONTRAST_KEY, INITIAL_CONTRAST);
  const size = cleanTextSize(rawSize), contrast = cleanContrast(rawContrast);
  const [theme, setTheme] = useTheme();
  const tab = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const start = useRef<{ y: number; pos: number; moved: boolean } | null>(null);
  const path = usePathname() ?? "/";
  // Nudges the tab (and its panel) off whatever real page content — a heading, a button, a card — happens to
  // land underneath its resting position on this page, instead of sitting on top of it. Only while at rest:
  // never fights an active drag, and never overrides where someone has deliberately dragged it mid-gesture.
  // Bounds mirror the tab's own [14%, MAX_TOP] CSS range (minus half its h-14 height, for the -translate-y-1/2
  // centring), so useOverlapDodge never settles on an offset that this component's own clamp() would then
  // silently cap to something else: that mismatch is what previously made the tab oscillate on pages dense
  // enough that the search had to range far from its default spot.
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const qsBounds = { minTop: vh * 0.14 - 28, maxTop: vh - 200 - 28 };
  const dodge = useOverlapDodge(tab, drag === null, Math.round(vh * 0.4), "[data-qs-chrome]", [pos, path], qsBounds);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("button, a")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); tab.current?.focus(); } };
    const onDown = (e: PointerEvent) => { const n = e.target as Node; if (!panel.current?.contains(n) && !tab.current?.contains(n)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, [open]);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    start.current = { y: e.clientY, pos, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = start.current;
    if (!s) return;
    if (!s.moved && Math.abs(e.clientY - s.y) < 5) return;
    s.moved = true;
    setDrag(clampPos(s.pos + ((e.clientY - s.y) / window.innerHeight) * 100));
  };
  const onPointerUp = () => {
    const s = start.current;
    start.current = null;
    if (s?.moved) { if (drag !== null) setPos(Math.round(drag)); setDrag(null); } else setOpen((o) => !o);
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    setPos(clampPos(pos + (e.key === "ArrowUp" ? -5 : 5)));
  };

  const chip = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line/40 px-3 text-[0.9375rem] font-semibold text-foreground transition-colors hover:border-civic disabled:opacity-40 aria-pressed:border-civic aria-pressed:bg-civic aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";
  // The narrow panel drops the explanation in brackets (Settings shows it in full), so the three choices stay one or two lines high.
  const themeLabel = { system: t.thSystem.replace(/\s*\(.*\)$/, ""), light: t.thLight, dark: t.thDark } as const;

  return (
    <div data-qs-chrome className="print:hidden">
      <button
        ref={tab}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t.qsOpen}
        aria-describedby={`${panelId}-hint`}
        title={t.qsOpen}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { start.current = null; setDrag(null); }}
        onKeyDown={onKeyDown}
        onClick={(e) => { if (e.detail === 0) setOpen((o) => !o); }}
        style={{ top: `calc(clamp(14%, ${pos}%, ${MAX_TOP}) + ${dodge}px)` }}
        className={`jk-qs-tab fixed end-0 z-40 flex h-14 w-11 -translate-y-1/2 touch-none select-none items-center justify-center rounded-s-2xl bg-brand-deep text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber ${drag !== null ? "cursor-grabbing" : "cursor-grab"} ${open ? "jk-qs-open" : ""}`}
      >
        <span aria-hidden className="jk-qs-grip absolute start-1 top-1/2 h-6 w-0.5 -translate-y-1/2 rounded-full bg-white/35" />
        <svg aria-hidden viewBox="0 0 24 24" className="jk-qs-gear size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </svg>
      </button>
      <span id={`${panelId}-hint`} className="sr-only">{t.qsMove}</span>
      <div
        ref={panel}
        id={panelId}
        role="dialog"
        aria-labelledby={titleId}
        hidden={!open}
        style={{ top: `clamp(calc(4.5rem + ${PANEL_H} / 2), calc(${pos}% + ${dodge}px), calc(100dvh - 0.5rem - ${PANEL_H} / 2))`, maxHeight: PANEL_H }}
        className="jk-qs-panel jk-card fixed end-14 z-40 w-[min(20rem,calc(100vw-4.5rem))] -translate-y-1/2 space-y-4 overflow-y-auto overscroll-contain rounded-2xl! p-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-[1.125rem] font-bold text-foreground">{t.qsTitle}</h2>
          <button type="button" onClick={() => { setOpen(false); tab.current?.focus(); }} className="inline-flex size-11 items-center justify-center rounded-full text-ink-2 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-civic" aria-label={t.qsClose}>
            <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-[0.9375rem] font-medium text-ink-2">{t.tuTextSize}</legend>
          <div className="flex gap-2">
            <button type="button" className={chip} disabled={size === "normal"} onClick={() => setSize(smaller(size))}><span aria-hidden>A−</span><span className="sr-only">{t.tuSmaller}</span></button>
            <button type="button" className={chip} aria-pressed={size === "normal"} onClick={() => setSize("normal")}><span aria-hidden>A</span><span className="sr-only">{t.tuNormal}</span></button>
            <button type="button" className={chip} disabled={size === "xlarge"} onClick={() => setSize(larger(size))}><span aria-hidden className="text-lg">A+</span><span className="sr-only">{t.tuLarger}</span></button>
          </div>
        </fieldset>
        <button type="button" role="switch" aria-checked={contrast === "high"} onClick={() => setContrast(contrast === "high" ? "normal" : "high")} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl text-start text-[1rem] font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
          {t.tuContrast}
          <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${contrast === "high" ? "bg-civic" : "bg-slate-300"}`}>
            <span className={`jk-qs-knob absolute top-1 size-5 rounded-full bg-white shadow ${contrast === "high" ? "start-6" : "start-1"}`} />
          </span>
        </button>
        {FLAGS.darkMode && (
          <fieldset className="space-y-2">
            <legend className="text-[0.9375rem] font-medium text-ink-2">{t.qsColours}</legend>
            <div className="grid grid-cols-3 gap-2">
              {THEMES.map((v) => (
                <button key={v} type="button" className={chip} aria-pressed={theme === v} onClick={() => setTheme(cleanTheme(v))}>{themeLabel[v]}</button>
              ))}
            </div>
          </fieldset>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-line/30 pt-3">
          <Link href="/settings" onClick={() => setOpen(false)} className="inline-flex min-h-11 items-center gap-1 font-semibold text-civic underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.qsAll}<span aria-hidden>→</span></Link>
        </div>
      </div>
    </div>
  );
}
