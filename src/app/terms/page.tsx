import Link from "next/link";
import { HelpIcon } from "@/components/help/HelpParts";
import LegalMeta from "@/components/LegalMeta";
import PlainSummary from "@/components/PlainSummary";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import Toc from "@/components/ui/Toc";
import { dict, getLang } from "@/lib/i18n";
import { fmtNum } from "@/lib/format";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("tmTitle");

export default async function Terms() {
  const lang = await getLang();
  const t = dict[lang];
  // The third rule is the list of what may not be posted: it gets a red card with a cross, so it is found at a glance.
  const rules = [t.tm1, t.tm2, t.tm3, t.tm4, t.tm5, t.tm6, t.tm7, t.tm8];
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.tmTitle}</h1>
      <p role="note" className="jk-rose flex items-start gap-2.5 rounded-2xl px-4 py-3 font-medium"><HelpIcon name="alert" className="mt-0.5 size-5" /><span>{t.tmEmergency}</span></p>
      <LegalMeta t={t} lang={lang} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
        <Toc label={t.b6Toc} items={[{ id: "plain", label: t.plainTitle }, { id: "original", label: t.b6TmRules }, { id: "takedown", label: t.tkTitle }]} />
        <div className="min-w-0 space-y-4">
          <div id="plain" className="scroll-mt-20">
            <PlainSummary t={t} page="terms" />
          </div>
          <div id="original" className="scroll-mt-20 space-y-4">
            <h2 className="jk-h2">{t.b6TmRules}</h2>
            <ol className="grid gap-3 sm:grid-cols-2">
              {rules.map((x, i) => (
                <li key={x} className={cx("flex gap-3 rounded-2xl p-4", i === 2 ? "jk-rose sm:col-span-2" : "jk-card")}>
                  <span aria-hidden className="jk-chip jk-chip-off grid size-8 shrink-0 place-items-center rounded-full font-semibold">{i === 2 ? <HelpIcon name="cross" className="size-5" /> : fmtNum(i + 1, lang)}</span>
                  <span className="min-w-0">{x}</span>
                </li>
              ))}
            </ol>
            <section id="takedown" aria-labelledby="takedown-h" className="jk-mint scroll-mt-20 space-y-3 rounded-2xl p-4 sm:p-5">
              <h2 id="takedown-h" className="jk-h3 flex items-center gap-2"><HelpIcon name="flag" className="size-5" />{t.tkTitle}</h2>
              <ul className="list-disc space-y-2 ps-5">{[t.tk1, t.tk2, t.tk3].map((x) => <li key={x}>{x}</li>)}</ul>
              <Link href="/challenge" className={`${buttonClass()} !rounded-full`}>{t.lgToChallenge}</Link>
            </section>
          </div>
          <Link href="/about" className="inline-flex min-h-11 items-center text-civic underline">{t.tmAbout}</Link>
        </div>
      </div>
    </div>
  );
}
