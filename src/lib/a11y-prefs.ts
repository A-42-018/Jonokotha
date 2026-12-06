/** Text size and contrast choices (WP 8). Device-local only: nothing here reaches an account or the server. */
export const TEXT_SIZE_KEY = "jk-text-size";
export const CONTRAST_KEY = "jk-contrast";
export const TEXT_SIZES = ["normal", "large", "xlarge"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
export const CONTRASTS = ["normal", "high"] as const;
export type Contrast = (typeof CONTRASTS)[number];

export const cleanTextSize = (v: unknown): TextSize => (TEXT_SIZES as readonly unknown[]).includes(v) ? (v as TextSize) : "normal";
export const cleanContrast = (v: unknown): Contrast => (CONTRASTS as readonly unknown[]).includes(v) ? (v as Contrast) : "normal";
export const smaller = (s: TextSize): TextSize => TEXT_SIZES[Math.max(0, TEXT_SIZES.indexOf(s) - 1)];
export const larger = (s: TextSize): TextSize => TEXT_SIZES[Math.min(TEXT_SIZES.length - 1, TEXT_SIZES.indexOf(s) + 1)];

/** Writes the two choices onto <html>; "normal" removes the attribute so the stylesheet default applies. */
export function applyPrefs(el: HTMLElement, size: TextSize, contrast: Contrast) {
  if (size === "normal") delete el.dataset.textSize; else el.dataset.textSize = size;
  if (contrast === "normal") delete el.dataset.contrast; else el.dataset.contrast = contrast;
}
