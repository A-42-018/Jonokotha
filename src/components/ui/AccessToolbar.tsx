"use client";
import { useEffect, useState } from "react";
import { useLocalValue } from "./useLocalValue";
import { useT } from "./useT";
import { applyPrefs, cleanContrast, cleanTextSize, CONTRAST_KEY, TEXT_SIZE_KEY, type Contrast, type TextSize } from "@/lib/a11y-prefs";

const INITIAL_SIZE: TextSize = "normal";
const INITIAL_CONTRAST: Contrast = "normal";

/** Applies the saved text size and contrast to <html> on every page. Renders nothing (the controls are in the quick settings tab and on the Settings page). */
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
