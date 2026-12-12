import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { dict, getLang } from "@/lib/i18n";
import { fmtNum } from "@/lib/format";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("mpMethodTitle");

/** How the responsiveness numbers are made. The steps follow the database function `constituency_responsiveness`. */
export default async function Method() {
  const lang = await getLang();
  const t = dict[lang];
  const steps = [
    [t.mrStep1Title, t.mrStep1Body],
    [t.mrStep2Title, t.mrStep2Body],
    [t.mrStep3Title, t.mrStep3Body],
    [t.mrStep4Title, t.mrStep4Body],
  ];
  const answers = [
    [t.mrQ1, t.mpMethodBody1],
    [t.mrQ2, t.mpMethodBody2],
    [t.mrQ3, t.mpMethodBody3],
    [t.mrQ4, t.mpMethodBody5],
  ];
  return (
    <div className="space-y-4">
      <Link href="/mp" className="inline-flex min-h-11 items-center gap-2 font-semibold text-civic"><span aria-hidden>←</span>{t.mpBackFind}</Link>
      <div className="space-y-1">
        <h1 className="jk-h1">{t.mpMethodTitle}</h1>
        <p className="text-muted">{t.mrMethodLead}</p>
      </div>
      <section aria-labelledby="steps" className="jk-card space-y-3 p-4 sm:p-5">
        <h2 id="steps" className="jk-h2">{t.mrStepsTitle}</h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, body], i) => (
            <li key={title} className={cx("flex items-start gap-3 rounded-2xl p-4 lg:flex-col lg:items-center lg:text-center", i === steps.length - 1 ? "jk-mint" : "jk-sand")}>
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-civic font-bold text-white">{fmtNum(i + 1, lang)}</span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="mt-1 block text-sm">{body}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="no-rank" className="jk-mint rounded-2xl border-l-4 border-civic p-4">
        <h2 id="no-rank" className="font-semibold">{t.mrRankTitle}</h2>
        <p className="mt-1 text-sm">{t.mpMethodBody4}</p>
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        {answers.map(([q, a]) => (
          <section key={q} className="jk-card space-y-1 p-4 sm:p-5">
            <h2 className="font-semibold">{q}</h2>
            <p className="text-sm">{a}</p>
          </section>
        ))}
      </div>
      <div className="flex justify-end">
        <Link href="/mp" className={cx(buttonClass({ size: "lg" }), "w-full !rounded-full sm:w-auto")}>{t.mpBackFind}</Link>
      </div>
    </div>
  );
}
