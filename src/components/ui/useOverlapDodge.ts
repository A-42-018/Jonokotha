"use client";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { dodgeOffset } from "./floatingOverlap";

/**
 * Tracks the smallest vertical nudge (px, signed; +down/-up) that keeps `ref`'s current on-screen box clear
 * of real page content, re-measuring on mount, on scroll/resize, on any DOM change, once web fonts finish
 * loading, and whenever an entry in `deps` changes (e.g. the route, or a position the user just finished
 * dragging to). `ignoreSelector` names this element's own chrome (and, for the Dadu button, QuickSettings'
 * chrome too) so it is never mistaken for content to avoid — see floatingOverlap.ts for why that exclusion
 * is one-directional between the two helpers. Pass `enabled: false` to hold the offset at 0 — e.g. while the
 * user is actively dragging the element themselves. `bounds`, if the caller's own styling clamps where the
 * offset can land (see floatingOverlap.ts's `dodgeOffset`), should name that same range, so the search never
 * proposes a value the caller's CSS would then silently re-clamp to something else.
 */
export function useOverlapDodge(ref: RefObject<HTMLElement | null>, enabled: boolean, maxAbsPx: number, ignoreSelector: string, deps: unknown[] = [], bounds?: { minTop: number; maxTop: number }): number {
  const [offset, setOffset] = useState(0);
  const offsetRef = useRef(0);

  useLayoutEffect(() => {
    if (!enabled) { offsetRef.current = 0; return; }
    let firstMeasure = true;
    let pending: number | null = null;
    let pendingStreak = 0;
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const live = el.getBoundingClientRect();
      if (live.width === 0 && live.height === 0) return;
      // undo whatever offset is already applied so each measurement starts from the true, un-nudged box
      const base = new DOMRect(live.x, live.y - offsetRef.current, live.width, live.height);
      const next = dodgeOffset(base, maxAbsPx, ignoreSelector, bounds);
      if (next === offsetRef.current) { pending = null; pendingStreak = 0; return; }
      // Applied right away on the first measurement of a fresh position/route, but after that only once the
      // same new value is seen on three measurements running: a sample point that lands almost exactly on a
      // text glyph's edge can get a different hit-test verdict from the browser between otherwise-identical
      // calls (observed directly: the same frozen rect, re-tested a second apart with nothing on the page
      // actually changing, sometimes read as clear and sometimes not). One or two agreeing misreads are not
      // enough to move the helper; three in a row is unlikely enough from chance alone to treat as real.
      if (pending === next) pendingStreak += 1; else { pending = next; pendingStreak = 1; }
      if (firstMeasure || pendingStreak >= 3) { offsetRef.current = next; setOffset(next); pending = null; pendingStreak = 0; }
      firstMeasure = false;
    };
    measure();
    let raf = 0;
    let cancelled = false;
    const onEvent = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; measure(); }); };
    window.addEventListener("scroll", onEvent, { passive: true });
    window.addEventListener("resize", onEvent);
    const mo = new MutationObserver((muts) => {
      // A mutation this helper's own last move caused (its chrome's `top` style, say) is not news: reacting
      // to it anyway fed a loop back into itself on pages where the fix was a larger offset, since each
      // self-move woke this same observer again. Only a mutation outside our own chrome is worth re-measuring
      // for — it might be new or shifted real content.
      if (muts.every((m) => m.target instanceof Element && m.target.closest(ignoreSelector))) return;
      onEvent();
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true });
    // A web font finishing (or a CSS transition/animation settling) reflows text without mutating the DOM,
    // so MutationObserver alone misses it; re-measure once fonts are in so the first paint isn't stale.
    document.fonts?.ready.then(() => { if (!cancelled) measure(); });
    // Backstop: a reflow with no DOM mutation and no font swap (an image finishing, a late web-font fallback
    // swap, a CSS transition) can still shift content under a helper; a slow poll catches it within a second
    // without the cost of a tight loop.
    const interval = window.setInterval(measure, 1000);
    return () => {
      cancelled = true;
      window.removeEventListener("scroll", onEvent);
      window.removeEventListener("resize", onEvent);
      mo.disconnect();
      cancelAnimationFrame(raf);
      window.clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, maxAbsPx, ignoreSelector, ...deps]);

  return enabled ? offset : 0;
}
