"use client";
import Link from "next/link";
import { useState } from "react";
import { HelpIcon } from "@/components/help/HelpParts";
import Button, { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { useLang } from "@/components/ui/useLang";
import { useLocalValue } from "@/components/ui/useLocalValue";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";

export const ONBOARDED_KEY = "jonokotha:onboarded:v1";
const ART = ["onboard-1-report", "onboard-2-track", "onboard-3-together"];

/** Three intro screens. Skippable at any step; finishing or skipping remembers it on this device. */
export default function Onboarding() {
  const t = useT();
  const lang = useLang();
  const [, setDone] = useLocalValue(ONBOARDED_KEY, false);
  const [i, setI] = useState(0);
  const titles = [t.obT1, t.obT2, t.obT3];
  const bodies = [t.obB1, t.obB2, t.obB3];
  const last = i === ART.length - 1;
  const chip = "jk-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold";
  return (
    <section aria-label={t.obAria} className="jk-card mx-auto flex w-full max-w-lg flex-col items-center gap-4 p-5 text-center sm:p-8">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex items-center gap-1.5">
          {ART.map((art, k) => <span key={art} className={cx("h-2 rounded-full", k === i ? "w-8 bg-civic" : "jk-track w-2")} />)}
        </span>
        <p className="text-sm font-semibold text-muted" aria-live="polite">{fillNum(t.obStep, { n: i + 1, total: ART.length }, lang)}</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/illustrations/${ART[i]}.svg`} alt="" className="jk-sand w-full max-w-44 rounded-2xl p-2 sm:max-w-56" />
      <h1 className="jk-h1">{titles[i]}</h1>
      <p className="max-w-sm text-muted">{bodies[i]}</p>
      <ul className="flex flex-wrap justify-center gap-2">
        <li className={cx(chip, "jk-chip-done")}><HelpIcon name="shield" className="size-4" />{t.auChipPrivate}</li>
        <li className={cx(chip, "jk-chip-off")}><HelpIcon name="user" className="size-4" />{t.auChipBrowse}</li>
      </ul>
      <div className="flex w-full flex-col items-center gap-1 pt-1">
        {last ? (
          <Link href="/" onClick={() => setDone(true)} className={cx(buttonClass({ size: "lg", full: true }), "jk-cta jk-cta-green !rounded-full")}>{t.obStart}</Link>
        ) : (
          <Button size="lg" full className="jk-cta jk-cta-green !rounded-full" onClick={() => setI(i + 1)}>
            {t.obNext}
            <HelpIcon name="arrow" />
          </Button>
        )}
        <div className="flex flex-wrap justify-center gap-x-6">
          {i > 0 && <Button variant="ghost" onClick={() => setI(i - 1)}>{t.obBack}</Button>}
          {!last && <Link href="/" onClick={() => setDone(true)} className="inline-flex min-h-11 items-center px-3 text-civic underline">{t.obSkip}</Link>}
        </div>
      </div>
    </section>
  );
}
