// Photo coach: a quick brightness and sharpness check that runs on the phone only. The photo is never uploaded for it.
// Pure maths on grey values so it is unit-tested; `analysePhoto` does the drawing to a small canvas.

export type PhotoTip = "dark" | "bright" | "blurry";

/** Tuning (rough, on a 0..255 grey scale of a 160 px wide copy): mean outside 45..215 is too dark or too bright; Laplacian variance under 40 is blurry. */
export const DARK_BELOW = 45;
export const BRIGHT_ABOVE = 215;
export const BLURRY_BELOW = 40;

export function luminance(data: ArrayLike<number>, w: number, h: number): Float32Array {
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  return g;
}

export function meanBrightness(g: Float32Array): number {
  if (!g.length) return 0;
  let s = 0;
  for (let i = 0; i < g.length; i++) s += g[i];
  return s / g.length;
}

/** Variance of a 4-neighbour Laplacian: low when edges are soft (shaky hand, wrong focus). */
export function sharpness(g: Float32Array, w: number, h: number): number {
  if (w < 3 || h < 3) return Infinity;
  let sum = 0, sumSq = 0, n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const l = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i];
      sum += l; sumSq += l * l; n++;
    }
  }
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

/** Which tips apply to these pixels (RGBA). An empty list means nothing to say. */
export function tipsFor(data: ArrayLike<number>, w: number, h: number): PhotoTip[] {
  const g = luminance(data, w, h);
  const m = meanBrightness(g);
  const tips: PhotoTip[] = [];
  if (m < DARK_BELOW) tips.push("dark");
  else if (m > BRIGHT_ABOVE) tips.push("bright");
  // A very dark or washed-out picture has no edges to measure, so blur is judged only when the light is fine.
  else if (sharpness(g, w, h) < BLURRY_BELOW) tips.push("blurry");
  return tips;
}

/** Draws a small copy of the photo and checks it. Returns [] when the browser cannot do it (the coach then stays silent, it never blocks). */
export async function analysePhoto(blob: Blob, width = 160): Promise<PhotoTip[]> {
  try {
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") return [];
    const bmp = await createImageBitmap(blob);
    try {
      const w = Math.min(width, bmp.width);
      const h = Math.max(1, Math.round(bmp.height * (w / bmp.width)));
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return [];
      ctx.drawImage(bmp, 0, 0, w, h);
      return tipsFor(ctx.getImageData(0, 0, w, h).data, w, h);
    } finally { bmp.close?.(); }
  } catch { return []; }
}
