"use client";
import { useRef, useState, type ImgHTMLAttributes, type PointerEvent } from "react";
import { cx, focusRing, ringOnDark } from "./cx";
import { useT } from "./useT";

const STEPS = [1, 1.5, 2, 3, 4];
const LENS = 220, POWER = 2.5;

type Lens = { left: number; top: number; src: string; size: string; position: string };

/** The round magnifier under a mouse pointer: the spot the pointer is on, POWER times larger than it is drawn. A finger gets the full screen viewer instead. */
function lensAt(e: PointerEvent<HTMLImageElement>): Lens | null {
  const el = e.currentTarget;
  if (e.pointerType !== "mouse" || !el.naturalWidth) return null;
  const box = el.getBoundingClientRect();
  // Where the picture itself is drawn inside its box: cropped (cover) or with space around it (contain).
  const pick = getComputedStyle(el).objectFit === "contain" ? Math.min : Math.max;
  const scale = pick(box.width / el.naturalWidth, box.height / el.naturalHeight);
  const w = el.naturalWidth * scale, h = el.naturalHeight * scale;
  const x = e.clientX - box.left - (box.width - w) / 2, y = e.clientY - box.top - (box.height - h) / 2;
  if (x < 0 || y < 0 || x > w || y > h) return null;
  return { left: e.clientX - LENS / 2, top: e.clientY - LENS / 2, src: el.currentSrc || el.src, size: `${w * POWER}px ${h * POWER}px`, position: `${LENS / 2 - x * POWER}px ${LENS / 2 - y * POWER}px` };
}

function Magnifier({ lens }: { lens: Lens | null }) {
  if (!lens) return null;
  return (
    <span aria-hidden data-lens className="pointer-events-none fixed z-50 block rounded-full border-2 border-white bg-no-repeat shadow-[0_6px_24px_rgb(0_0_0/0.45)]"
      style={{ left: lens.left, top: lens.top, width: LENS, height: LENS, backgroundImage: `url("${lens.src}")`, backgroundSize: lens.size, backgroundPosition: lens.position }} />
  );
}

/**
 * A photo with a magnifier under the mouse pointer, which also opens full screen on a click or tap, on the native <dialog> (focus trap and Esc come from the browser). There it zooms with the
 * buttons, the + and - keys or a double tap, and is moved by dragging or scrolling. The viewer exists only while it is open.
 */
export default function ZoomImage({ src, alt, className, buttonClassName = "relative block w-full", ...img }: ImgHTMLAttributes<HTMLImageElement> & { src: string; alt: string; buttonClassName?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(0);
  const [lens, setLens] = useState<Lens | null>(null);
  const photo = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  const zoomTo = (next: number) => {
    const el = photo.current;
    // The width the whole photo has when it just fits the screen; zoom steps multiply it.
    if (zoom === 1 && el?.naturalHeight) setFit(Math.min(el.clientWidth, (el.clientHeight * el.naturalWidth) / el.naturalHeight));
    setZoom(next);
  };
  const step = (by: 1 | -1) => zoomTo(STEPS[Math.min(STEPS.length - 1, Math.max(0, STEPS.indexOf(zoom) + by))]);
  const close = () => { setOpen(false); setZoom(1); setLens(null); };
  // A finger already pans a scrolling box; this gives a mouse the same.
  const grab = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || zoom === 1) return;
    e.preventDefault();
    drag.current = { x: e.clientX, y: e.clientY, left: e.currentTarget.scrollLeft, top: e.currentTarget.scrollTop };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (!from) return;
    e.currentTarget.scrollLeft = from.left - (e.clientX - from.x);
    e.currentTarget.scrollTop = from.top - (e.clientY - from.y);
  };
  const tool = cx("inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/15 text-xl font-bold text-white hover:bg-white/25 disabled:opacity-40", ringOnDark);

  return (
    <>
      <button type="button" onClick={() => { setLens(null); setOpen(true); }} aria-haspopup="dialog" aria-label={`${t.zmOpen}: ${alt}`} className={cx("cursor-zoom-in", buttonClassName, focusRing)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className={className} {...img} onPointerMove={(e) => setLens(lensAt(e))} onPointerLeave={() => setLens(null)} />
        {!open && <Magnifier lens={lens} />}
        <span aria-hidden className="pointer-events-none absolute bottom-2 end-2 grid size-9 place-items-center rounded-full bg-black/70 text-white">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5M11 8v6M8 11h6" /></svg>
        </span>
      </button>
      {open && (
        <dialog
          ref={(d) => { if (d && !d.open) d.showModal?.(); }}
          aria-label={alt}
          onClose={close}
          onKeyDown={(e) => { if (e.key === "+" || e.key === "=") step(1); if (e.key === "-") step(-1); }}
          className="m-0 flex h-dvh max-h-none w-full max-w-none flex-col bg-black/95 p-0 text-white"
        >
          <div className="flex items-center justify-end gap-2 p-2">
            <button type="button" onClick={() => step(-1)} disabled={zoom === STEPS[0]} aria-label={t.zmOut} className={tool}>−</button>
            <button type="button" onClick={() => step(1)} disabled={zoom === STEPS[STEPS.length - 1]} aria-label={t.zmIn} className={tool}>+</button>
            <button type="button" onClick={close} aria-label={t.uiClose} className={tool}>✕</button>
          </div>
          <div onPointerDown={grab} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}
            className={cx("flex min-h-0 flex-1 overflow-auto p-2", zoom > 1 && "cursor-grab")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={photo} src={src} alt={alt} draggable={false} onDoubleClick={() => zoomTo(zoom === 1 ? 2 : 1)}
              onPointerMove={(e) => setLens(zoom === 1 ? lensAt(e) : null)} onPointerLeave={() => setLens(null)}
              style={zoom > 1 && fit ? { width: fit * zoom } : undefined}
              className={zoom > 1 && fit ? "m-auto h-auto max-w-none shrink-0" : "size-full cursor-zoom-in object-contain"} />
          </div>
          {zoom === 1 && <Magnifier lens={lens} />}
        </dialog>
      )}
    </>
  );
}
