"use client";
import { HelpIcon } from "@/components/help/HelpParts";
import Segmented from "@/components/ui/Segmented";
import SwitchRow from "@/components/ui/SwitchRow";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useLocalValue } from "@/components/ui/useLocalValue";
import { useNumerals, usePersonalModes } from "@/components/ui/usePersonalization";
import { useT } from "@/components/ui/useT";
import { useTheme } from "@/components/ui/useTheme";
import { cleanContrast, cleanTextSize, CONTRAST_KEY, TEXT_SIZE_KEY, type Contrast, type TextSize } from "@/lib/a11y-prefs";
import { cleanNumerals } from "@/lib/numerals";
import { DEFAULT_THEME } from "@/lib/theme";

// The Settings choices that live on this device only. Footer, quick settings and this page share the same stored values.
const INITIAL_SIZE: TextSize = "normal";
const INITIAL_CONTRAST: Contrast = "normal";

/** The two languages. The one in use is marked; the other is the same switch link as in the header. */
export function LanguageChoice() {
  const t = useT();
  const lang = useLang();
  const pill = "jk-seg flex min-h-12 flex-1 items-center justify-center rounded-full px-4 font-semibold";
  return (
    <div>
      <p className="mb-2 font-medium">{t.seAppLang}</p>
      <div className="flex gap-2">
        {([["bn", "বাংলা"], ["en", "English"]] as const).map(([code, name]) => code === lang
          ? <span key={code} lang={code} aria-current="true" className={pill}>{name}</span>
          : <a key={code} href="/lang" lang={code} className={pill}>{name}</a>)}
      </div>
    </div>
  );
}

export function NumeralsChoice() {
  const t = useT();
  const [numerals, setNumerals] = useNumerals();
  return (
    <div className="space-y-2">
      <Segmented legend={t.pzNumHead} value={numerals} onChange={(v) => setNumerals(cleanNumerals(v))}
        options={[{ value: "auto", label: t.seNumAuto }, { value: "bn", label: t.seNumBn }, { value: "latin", label: t.seNumLatin }]} />
      <p className="text-sm text-muted">{t.pzNumNote}</p>
    </div>
  );
}

export function TextSizeChoice() {
  const t = useT();
  const [raw, setSize] = useLocalValue<TextSize>(TEXT_SIZE_KEY, INITIAL_SIZE);
  return (
    <Segmented legend={t.tuTextSize} value={cleanTextSize(raw)} onChange={(v) => setSize(cleanTextSize(v))}
      options={[{ value: "normal", label: t.seSizeNormal }, { value: "large", label: t.seSizeLarge }, { value: "xlarge", label: t.seSizeXl }]} />
  );
}

export function ContrastSwitch() {
  const t = useT();
  const [raw, setContrast] = useLocalValue<Contrast>(CONTRAST_KEY, INITIAL_CONTRAST);
  return <SwitchRow label={t.tuContrast} checked={cleanContrast(raw) === "high"} onChange={(e) => setContrast(e.target.checked ? "high" : "normal")} />;
}

/** Simple language and speak-first. */
export function EasyModes() {
  const t = useT();
  const [modes, setModes] = usePersonalModes();
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className="sr-only">{t.pzDeviceHead}</legend>
      <SwitchRow label={t.pzSimple} hint={t.pzSimpleHint} checked={modes.simple} onChange={(e) => setModes({ ...modes, simple: e.target.checked })} />
      <SwitchRow label={t.pzVoice} hint={t.pzVoiceHint} checked={modes.voiceFirst} onChange={(e) => setModes({ ...modes, voiceFirst: e.target.checked })} />
      <p className="mt-1 text-sm text-muted">{t.pzDeviceNote}</p>
    </fieldset>
  );
}

/** Puts text size, contrast and page colours back to how they started. Nothing else changes, so it needs no "are you sure". */
export function ResetDisplayButton() {
  const t = useT();
  const toast = useToast();
  const [, setSize] = useLocalValue<TextSize>(TEXT_SIZE_KEY, INITIAL_SIZE);
  const [, setContrast] = useLocalValue<Contrast>(CONTRAST_KEY, INITIAL_CONTRAST);
  const [, setTheme] = useTheme();
  return (
    <button type="button" onClick={() => { setSize(INITIAL_SIZE); setContrast(INITIAL_CONTRAST); setTheme(DEFAULT_THEME); toast("success", t.seResetDone); }}
      className="jk-card inline-flex min-h-11 items-center gap-2 rounded-full! px-4 font-semibold text-civic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
      <HelpIcon name="reset" className="size-4" />
      {t.seResetDisplay}
    </button>
  );
}
