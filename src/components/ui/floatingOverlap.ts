/**
 * Generic hit-testing so the two always-on floating helpers (QuickSettings tab, Dadu button) can tell whether
 * they are currently sitting on top of real page content — a link, button, form control, heading or plain
 * text — without every page having to register anything. Each helper tags its own on-screen chrome with a
 * data attribute (`data-qs-chrome`, `data-dadu-chrome`) and passes it as `ignoreSelector` so it never treats
 * its own button/panel as "content" to avoid. The relationship between the two helpers is one-directional:
 * Dadu ignores both chromes (it only reacts to real page content), while QuickSettings ignores only its own
 * chrome — so it also naturally avoids sitting on Dadu (a plain `<button>` already matches `CONTENT_SELECTOR`).
 * Avoiding each other both ways would risk the two chasing one another back and forth.
 */

const CONTENT_SELECTOR =
  "a,button,input,select,textarea,label,[role='button'],[role='link'],[role='radio'],[role='tab'],[role='switch'],[role='checkbox'],h1,h2,h3,h4,h5,h6,[role='heading']";

type CaretDocument = Document & {
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
  caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node } | null;
};

function hasCaretTextAt(x: number, y: number): boolean {
  const doc = document as CaretDocument;
  let node: Node | null = null;
  try {
    const range = doc.caretRangeFromPoint?.(x, y);
    node = range ? range.startContainer : (doc.caretPositionFromPoint?.(x, y)?.offsetNode ?? null);
  } catch {
    return false; // some browsers throw for a point outside the layout viewport
  }
  if (!node || node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) return false;
  // caretRangeFromPoint/caretPositionFromPoint snap to the *nearest* text even when it isn't actually
  // under (x, y); confirm the point really falls inside one of that text node's own rendered line boxes
  // before counting it as content here, or any text block anywhere near (x, y) would count as a "hit".
  const full = document.createRange();
  full.selectNodeContents(node);
  for (const r of full.getClientRects()) {
    if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1) return true;
  }
  return false;
}

function hasContentAt(x: number, y: number, ignoreSelector: string): boolean {
  if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
  if (typeof document.elementsFromPoint !== "function") return false;
  const top = document.elementsFromPoint(x, y).find((el) => !el.closest(ignoreSelector));
  if (!top) return false;
  if (top.closest(CONTENT_SELECTOR)) return true;
  return hasCaretTextAt(x, y);
}

/** True if `rect` (a floating helper's current on-screen box) currently sits on top of real page content. */
export function overlapsPageContent(rect: DOMRect, ignoreSelector: string): boolean {
  if (rect.width === 0 && rect.height === 0) return false;
  // Rounded to whole device pixels: rect's own edges come from a CSS clamp()/calc() chain and carry a
  // fractional remainder (e.g. 588.11...) that has nothing to do with where any real content actually sits.
  // Sampling at that exact fraction, right by a text glyph's edge, got a different hit-test verdict between
  // otherwise-identical calls (sub-pixel text metrics are not guaranteed stable across layout passes), which
  // is what made a helper settle, then unsettle, then resettle a few pixels off on some pages.
  const xs = [Math.round(rect.left + 2), Math.round((rect.left + rect.right) / 2), Math.round(rect.right - 2)];
  const ys = [Math.round(rect.top + 2), Math.round((rect.top + rect.bottom) / 2), Math.round(rect.bottom - 2)];
  for (const y of ys) for (const x of xs) if (hasContentAt(x, y, ignoreSelector)) return true;
  return false;
}

/**
 * The smallest vertical shift (px, signed: negative up, positive down) that clears `rect` of page content,
 * searching up and down in `stepPx` increments up to `maxAbsPx`. Returns 0 if `rect` is already clear, or if
 * nothing within range is (the caller keeps its current position rather than moving arbitrarily far).
 *
 * `bounds` caps how far the candidate's own top edge may land (defaults to the viewport edges). Pass the
 * same range the caller's CSS would otherwise clamp the result to — e.g. QuickSettings' own [14%, MAX_TOP]
 * draggable range — so the returned offset is never one the caller's styling would silently re-clamp; a
 * value that renders differently from what was asked for breaks the caller's "undo this offset next time"
 * math, which is what previously caused QuickSettings to oscillate on content-dense pages.
 */
export function dodgeOffset(
  rect: DOMRect,
  maxAbsPx: number,
  ignoreSelector: string,
  bounds?: { minTop: number; maxTop: number },
  stepPx = 8,
): number {
  const minTop = bounds?.minTop ?? 0;
  const maxTop = bounds?.maxTop ?? window.innerHeight - rect.height;
  if (!overlapsPageContent(rect, ignoreSelector)) return 0;
  for (let d = stepPx; d <= maxAbsPx; d += stepPx) {
    for (const dir of [-1, 1]) {
      const moved = new DOMRect(rect.x, rect.y + dir * d, rect.width, rect.height);
      // a candidate outside the helper's own allowed range trivially can't be "the" fix to settle on
      if (moved.top < minTop || moved.top > maxTop) continue;
      if (!overlapsPageContent(moved, ignoreSelector)) return dir * d;
    }
  }
  return 0;
}
