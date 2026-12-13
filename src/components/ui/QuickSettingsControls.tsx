"use client";
import Link from "next/link";
import { useLocalValue } from "./useLocalValue";
import { useTheme } from "./useTheme";
import { useT } from "./useT";
import { cleanContrast, cleanTextSize, CONTRAST_KEY, larger, smaller, TEXT_SIZE_KEY, type Contrast, type TextSize } from "@/lib/a11y-prefs";
import { FLAGS } from "@/lib/flags-more";
import { cleanTheme, THEMES } from "@/lib/theme";

const INITIAL_SIZE: TextSize = "normal";
const INITIAL_CONTRAST: Contrast = "normal";

/**
 * Text size, contrast, page colours and the link to all settings. Used by the desktop quick-settings tab and by the header tools panel on phones.
 * The choices are the same device-local ones as Settings (AccessToolbar and ThemeApplier apply them), so nothing reaches an account.
 */
export default function QuickSettingsControls({ onNavigate }: { onNavigate: () => void }) {
  const t = useT();
  const [rawSize, setSize] = useLocalValue<TextSize>(TEXT_SIZE_KEY, INITIAL_SIZE);
  const [rawContrast, setContrast] = useLocalValue<Contrast>(CONTRAST_KEY, INITIAL_CONTRAST);
  const size = cleanTextSize(rawSize), contrast = cleanContrast(rawContrast);
  const [theme, setTheme] = useTheme();
  const chip = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line/40 px-3 text-[0.9375rem] font-semibold text-foreground transition-colors hover:border-civic disabled:opacity-40 aria-pressed:border-civic aria-pressed:bg-civic aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";
  // The narrow panel drops the explanation in brackets (Settings shows it in full), so the three choices stay one or two lines high.
  const themeLabel = { system: t.thSystem.replace(/\s*\(.*\)$/, ""), light: t.thLight, dark: t.thDark } as const;
  return (
    <>
      <fieldset className="space-y-2">
        <legend className="text-[0.9375rem] font-medium text-ink-2">{t.tuTextSize}</legend>
        <div className="flex gap-2">
          <button type="button" className={chip} disabled={size === "normal"} onClick={() => setSize(smaller(size))}><span aria-hidden>A−</span><span className="sr-only">{t.tuSmaller}</span></button>
          <button type="button" className={chip} aria-pressed={size === "normal"} onClick={() => setSize("normal")}><span aria-hidden>A</span><span className="sr-only">{t.tuNormal}</span></button>
          <button type="button" className={chip} disabled={size === "xlarge"} onClick={() => setSize(larger(size))}><span aria-hidden className="text-lg">A+</span><span className="sr-only">{t.tuLarger}</span></button>
        </div>
      </fieldset>
      <button type="button" role="switch" aria-checked={contrast === "high"} onClick={() => setContrast(contrast === "high" ? "normal" : "high")} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl text-start text-[1rem] font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
        {t.tuContrast}
        <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${contrast === "high" ? "bg-civic" : "bg-slate-300"}`}>
          <span className={`jk-qs-knob absolute top-1 size-5 rounded-full bg-white shadow ${contrast === "high" ? "start-6" : "start-1"}`} />
        </span>
      </button>
      {FLAGS.darkMode && (
        <fieldset className="space-y-2">
          <legend className="text-[0.9375rem] font-medium text-ink-2">{t.qsColours}</legend>
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map((v) => (
              <button key={v} type="button" className={chip} aria-pressed={theme === v} onClick={() => setTheme(cleanTheme(v))}>{themeLabel[v]}</button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex items-center justify-between gap-3 border-t border-line/30 pt-3">
        <Link href="/settings" onClick={onNavigate} className="inline-flex min-h-11 items-center gap-1 font-semibold text-civic underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.qsAll}<span aria-hidden>→</span></Link>
      </div>
    </>
  );
}
