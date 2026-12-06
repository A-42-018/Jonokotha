"use client";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

const ART = "/illustrations/home";
const SIZES = "(min-width: 90rem) 1376px, 100vw";
const NUDGE_MS = 1800;

export type BeforeAfterLabels = { before: string; after: string; group: string; slider: string; value: string };

const clamp = (n: number) => Math.min(100, Math.max(0, n));
const srcSet = (name: string, ext: string) => [800, 1200, 1493].map((w) => `${ART}/compare-${name}-${w}.${ext} ${w}w`).join(", ");

function Pic({ name }: { name: "before" | "after" }) {
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet(name, "avif")} sizes={SIZES} />
      <source type="image/webp" srcSet={srcSet(name, "webp")} sizes={SIZES} />
      {/* Same object-position on both pictures so the two layers line up where the phone crop applies. */}
      <img
        src={`${ART}/compare-${name}-1200.webp`}
        srcSet={srcSet(name, "webp")}
        sizes={SIZES}
        width={1493}
        height={640}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className="pointer-events-none absolute inset-0 size-full select-none object-cover object-[60%_50%]"
      />
    </picture>
  );
}

/**
 * Before/after compare slider. BEFORE is the left layer, AFTER is clipped to the right of the divider. `pos` is the percent of the frame that shows
 * BEFORE (0 to 100). The pictures are illustrations: the caption beside this component says so. Pointer events (mouse, touch, pen) with capture;
 * touch-action pan-y keeps vertical page scroll working on phones. One gentle nudge on first view, never with reduced motion, stopped by any input.
 */
export default function BeforeAfter({ labels, lang }: { labels: BeforeAfterLabels; lang: "bn" | "en" }) {
  const [pos, setPos] = useState(50);
  const [dragging, setDragging] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const raf = useRef(0);

  const stopNudge = useCallback(() => {
    touched.current = true;
    cancelAnimationFrame(raf.current);
  }, []);

  useEffect(() => {
    const el = frame.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting) || touched.current) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (now: number) => {
        if (touched.current) return;
        const t = Math.min(1, (now - t0) / NUDGE_MS);
        setPos(50 - 10 * Math.sin(2 * Math.PI * t)); // 50 -> 40 -> 60 -> 50
        if (t < 1) raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf.current); };
  }, []);

  const fromX = (clientX: number) => {
    const r = frame.current?.getBoundingClientRect();
    if (r && r.width > 0) setPos(clamp(((clientX - r.left) / r.width) * 100));
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stopNudge();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    fromX(e.clientX);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => { if (dragging) fromX(e.clientX); };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    setDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -10, PageUp: 10 };
    let next: number | null = null;
    if (e.key in step) next = pos + step[e.key];
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 100;
    if (next === null) return;
    e.preventDefault();
    stopNudge();
    setPos(clamp(next));
  };

  const now = Math.round(pos);
  const loc = lang === "bn" ? "bn-BD-u-nu-beng" : "en";
  const text = labels.value.replace("{before}", now.toLocaleString(loc, { useGrouping: false })).replace("{after}", (100 - now).toLocaleString(loc, { useGrouping: false }));
  const pill = "pointer-events-none absolute top-3 rounded-full bg-black/70 px-3 py-1.5 text-sm font-semibold uppercase tracking-wider text-white sm:text-base";

  return (
    <div
      ref={frame}
      role="group"
      aria-label={labels.group}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className="jk-card relative aspect-[4/3] w-full cursor-ew-resize touch-pan-y select-none overflow-hidden rounded-2xl sm:aspect-[7/3]"
    >
      <Pic name="before" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
        <Pic name="after" />
      </div>
      <span aria-hidden className={`${pill} left-3`}>{labels.before}</span>
      <span aria-hidden className={`${pill} right-3`}>{labels.after}</span>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#fff] shadow-[0_0_0_1px_rgb(0_0_0/0.3),0_0_10px_rgb(0_0_0/0.45)]" style={{ left: `${pos}%` }} />
      <div
        role="slider"
        tabIndex={0}
        aria-label={labels.slider}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={now}
        aria-valuetext={text}
        aria-orientation="horizontal"
        onKeyDown={key}
        onFocus={stopNudge}
        data-dragging={dragging || undefined}
        style={{ left: `${pos}%` }}
        className="absolute top-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#1b2a22] bg-[#fff] text-[#1b2a22] shadow-[0_2px_10px_rgb(0_0_0/0.4)] transition-transform duration-150 data-[dragging]:scale-110 motion-reduce:transition-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-civic"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m9 7-5 5 5 5M15 7l5 5-5 5" /></svg>
      </div>
    </div>
  );
}
