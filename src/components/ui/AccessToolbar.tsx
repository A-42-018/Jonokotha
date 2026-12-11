"use client";
import { useEffect, useState } from "react";
import { useLocalValue } from "./useLocalValue";
import { useT } from "./useT";
import { applyPrefs, cleanContrast, cleanTextSize, CONTRAST_KEY, larger, smaller, TEXT_SIZE_KEY, type Contrast, type TextSize } from "@/lib/a11y-prefs";

const INITIAL_SIZE: TextSize = "normal";
const INITIAL_CONTRAST: Contrast = "normal";
const btn = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-white/40 px-2 text-sm text-white font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";

/** Applies the saved text size and contrast to <html> on every page. Renders nothing (the top strip was removed; the controls live in the footer). */
export default function AccessToolbar() {
  const [rawSize] = useLocalValue<TextSize>(TEXT_SIZE_KEY, INITIAL_SIZE);
  const [rawContrast] = useLocalValue<Contrast>(CONTRAST_KEY, INITIAL_CONTRAST);
  const size = cleanTextSize(rawSize), contrast = cleanContrast(rawContrast);
  useEffect(() => { applyPrefs(document.documentElement, size, contrast); }, [size, contrast]);
  return null;
}

/** WP 7 U5: today's Bangla date, shown in the home hero. Browser only (server render shows nothing), so no hydration mismatch.
 * The calendar code is fetched after the page, so it is not part of the first-load JavaScript; the empty line keeps its height. */
export function BanglaToday({ className = "" }: { className?: string }) {
  const t = useT();
  const [today, setToday] = useState("");
  useEffect(() => { void import("@/lib/bangla-date").then((m) => setToday(m.formatBanglaDate(Date.now())), () => { /* offline: the line stays empty */ }); }, []);
  return <p lang="bn" className={`min-h-6 ${className}`} aria-label={t.tuBnTitle}>{today}</p>;
}

/** WP 8: text size (A- A A+), a contrast switch and a language switch. Size and contrast are kept on this device only. Shown in the footer. */
export function AccessControls() {
  const t = useT();
  const [rawSize, setSize] = useLocalValue<TextSize>(TEXT_SIZE_KEY, INITIAL_SIZE);
  const [rawContrast, setContrast] = useLocalValue<Contrast>(CONTRAST_KEY, INITIAL_CONTRAST);
  const size = cleanTextSize(rawSize), contrast = cleanContrast(rawContrast);
  return (
    <section aria-label={t.tuTextSize} className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-white/80">{t.tuTextSize}</span>
      <div className="flex items-center gap-1">
        <button type="button" className={btn} disabled={size === "normal"} onClick={() => setSize(smaller(size))}><span aria-hidden>A−</span><span className="sr-only">{t.tuSmaller}</span></button>
        <button type="button" className={btn} aria-pressed={size === "normal"} onClick={() => setSize("normal")}><span aria-hidden>A</span><span className="sr-only">{t.tuNormal}</span></button>
        <button type="button" className={btn} disabled={size === "xlarge"} onClick={() => setSize(larger(size))}><span aria-hidden>A+</span><span className="sr-only">{t.tuLarger}</span></button>
        <button type="button" className={btn} aria-pressed={contrast === "high"} aria-label={t.tuContrast} title={contrast === "high" ? t.tuContrastOn : t.tuContrast} onClick={() => setContrast(contrast === "high" ? "normal" : "high")}><span aria-hidden>◐</span></button>
      </div>
      {/* Same route handler as the header switch (sets the language cookie and returns to this page), so a plain anchor works without JavaScript too. */}
      <span className="text-sm text-white/80">{t.fpTbLang}</span>
      <a href="/lang" aria-label={t.navLangSwitch} className={btn}>{t.switchLang}</a>
    </section>
  );
}
