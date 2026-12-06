"use client";
import { useEffect, useSyncExternalStore } from "react";
import { useLocalValue } from "./useLocalValue";
import { useT } from "./useT";
import { applyPrefs, cleanContrast, cleanTextSize, CONTRAST_KEY, larger, smaller, TEXT_SIZE_KEY, type Contrast, type TextSize } from "@/lib/a11y-prefs";
import { formatBanglaDate } from "@/lib/bangla-date";

const noopSubscribe = () => () => {};
const INITIAL_SIZE: TextSize = "normal";
const INITIAL_CONTRAST: Contrast = "normal";
const btn = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";

/** WP 8: text size (A- A A+) and a contrast switch, kept on this device only and applied to <html>. WP 7 U5: the Bangla date on the left. */
export default function AccessToolbar() {
  const t = useT();
  const [rawSize, setSize] = useLocalValue<TextSize>(TEXT_SIZE_KEY, INITIAL_SIZE);
  const [rawContrast, setContrast] = useLocalValue<Contrast>(CONTRAST_KEY, INITIAL_CONTRAST);
  const size = cleanTextSize(rawSize), contrast = cleanContrast(rawContrast);
  // The date exists only in the browser (server render shows nothing), so no hydration mismatch and no state set in an effect.
  const today = useSyncExternalStore(noopSubscribe, () => formatBanglaDate(Date.now()), () => "");
  useEffect(() => { applyPrefs(document.documentElement, size, contrast); }, [size, contrast]);
  return (
    <section aria-label={t.tuTextSize} className="border-b border-slate-200 bg-cream">
      <div className="mx-auto flex w-full max-w-[90rem] 2xl:max-w-[120rem] flex-wrap items-center justify-between gap-x-3 px-3 text-sm min-[360px]:px-4 sm:px-6 lg:px-8">
        <p lang="bn" className="min-h-6 py-1 text-muted" aria-label={t.tuBnTitle}>{today}</p>
        <div className="flex items-center gap-1 py-0.5">
          <button type="button" className={btn} disabled={size === "normal"} onClick={() => setSize(smaller(size))}><span aria-hidden>A−</span><span className="sr-only">{t.tuSmaller}</span></button>
          <button type="button" className={btn} aria-pressed={size === "normal"} onClick={() => setSize("normal")}><span aria-hidden>A</span><span className="sr-only">{t.tuNormal}</span></button>
          <button type="button" className={btn} disabled={size === "xlarge"} onClick={() => setSize(larger(size))}><span aria-hidden>A+</span><span className="sr-only">{t.tuLarger}</span></button>
          <button type="button" className={btn} aria-pressed={contrast === "high"} aria-label={t.tuContrast} title={contrast === "high" ? t.tuContrastOn : t.tuContrast} onClick={() => setContrast(contrast === "high" ? "normal" : "high")}><span aria-hidden>◐</span></button>
        </div>
      </div>
    </section>
  );
}
