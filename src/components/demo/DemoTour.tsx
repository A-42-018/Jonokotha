import Link from "next/link";
import Card from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/Button";
import { TOUR_STEPS, tourSeconds } from "@/lib/demo/tour";
import { fmtNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";

/** WP 12 (U1): the numbered three-minute tour. Server component. */
export default function DemoTour({ t, lang }: { t: Dict; lang: Lang }) {
  return (
    <section aria-labelledby="demo-tour" className="space-y-3">
      <div>
        <h2 id="demo-tour" className="jk-h2">{t.dkTourTitle}</h2>
        <p className="text-muted">{t.dkTourLead} {t.dkTourTotal}.</p>
      </div>
      <ol className="space-y-3">
        {TOUR_STEPS.map((s) => {
          return (
            <li key={s.n}>
              <Card className="flex gap-3">
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-civic text-lg font-bold text-white">{fmtNum(s.n, lang)}</span>
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="jk-h3 break-words"><span className="sr-only">{t.dkStepWord} {fmtNum(s.n, lang)}: </span>{t[`${s.key}Title` as const]}</h3>
                  <p className="text-muted">{t[`${s.key}Body` as const]}</p>
                  {s.needsSignIn && <p className="text-sm">{t.dkTs4Note}</p>}
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-muted">{fmtNum(s.seconds, lang)} {t.dkSecs}</span>
                  </p>
                  <Link href={s.href} className={buttonClass({ variant: "secondary" })}>{t.dkOpen}</Link>
                </div>
              </Card>
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-muted">{fmtNum(tourSeconds(), lang)} {t.dkSecs}</p>
    </section>
  );
}
