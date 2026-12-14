/** Runs `fn` once the browser is idle (or after `fallbackMs` where requestIdleCallback is missing). Returns a function that cancels it. */
export function whenIdle(fn: () => void, fallbackMs = 1500): () => void {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
  if (w.requestIdleCallback) {
    const id = w.requestIdleCallback(fn, { timeout: 4000 });
    return () => w.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(fn, fallbackMs);
  return () => clearTimeout(id);
}
