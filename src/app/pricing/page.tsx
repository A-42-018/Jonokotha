import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { cx } from "@/components/ui/cx";
import { dict, getLang, type Dict } from "@/lib/i18n";
import { ADDONS, MODULES, PLANS, type Module } from "@/lib/plans";
import { priceText } from "@/lib/price-text";

export async function generateMetadata(): Promise<Metadata> {
  return { title: dict[await getLang()].sxPrTitle };
}

const link = "inline-flex min-h-11 items-center text-civic underline";
const features = (t: Dict): Record<Module, string[]> => ({
  core: [t.sxCore1, t.sxCore2, t.sxCore3, t.sxCore4, t.sxCore5, t.sxCore6, t.sxCore7],
  release11: [t.sxR11a, t.sxR11b, t.sxR11c, t.sxR11d],
  release2: [t.sxR2a, t.sxR2b, t.sxR2c, t.sxR2d, t.sxR2e, t.sxR2f, t.sxR2g],
});

/**
 * Plans and prices (BM-4). The figures come from lib/plans.ts and are launch prices to test, which the page says
 * before any number. Nothing is sold here: there is no payment anywhere in the app.
 */
export default async function Pricing() {
  const lang = await getLang();
  const t = dict[lang];
  const list = features(t);
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h1 className="jk-h1">{t.sxPrTitle}</h1>
        <p className="text-muted">{t.sxPrLead}</p>
      </div>
      <p role="note" className="rounded-2xl border border-amber/60 bg-amber/10 p-4 font-medium">{t.sxPrTest}</p>
      <Card tone="info" title={t.sxPrFreeTitle}><p>{t.sxPrFreeBody}</p></Card>

      <section aria-labelledby="plans" className="space-y-3">
        <h2 id="plans" className="jk-h2">{t.sxPrPlansTitle}</h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {PLANS.map((p) => {
            const price = priceText(p, t, lang);
            return (
              <li key={p.key} className="jk-card flex flex-col gap-3 p-4 sm:p-5">
                <div>
                  <h3 className="jk-h3">{t[`sxPlan_${p.key}`]}</h3>
                  <p className="mt-1 text-sm text-muted">{t[`sxPlanFor_${p.key}`]}</p>
                </div>
                <p>
                  <span className={cx("block font-bold", p.bdt ? "text-2xl" : "text-lg")}>{price.bdt}</span>
                  {p.bdt && <span className="block text-sm text-muted">{t.sxPrPerMonth} · {price.usd}</span>}
                </p>
                {p.modules.length > 0 && (
                  <ul className="mt-auto flex flex-wrap gap-2">
                    {p.modules.map((m) => <li key={m}><a href={`#mod-${m}`} className="jk-sand inline-flex min-h-11 items-center rounded-full border border-slate-300 px-3 text-sm font-semibold">{t[`sxMod_${m}`]}</a></li>)}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="parts" className="space-y-3">
        <h2 id="parts" className="jk-h2">{t.sxPrModTitle}</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {MODULES.map((m) => (
            <Card key={m} id={`mod-${m}`} headingAs="h3" title={t[`sxMod_${m}`]} className="scroll-mt-24">
              <ul className="list-disc space-y-1 ps-5">{list[m].map((x) => <li key={x}>{x}</li>)}</ul>
            </Card>
          ))}
        </div>
      </section>

      <Card tone="info" title={t.sxSafetyTitle}><p>{t.sxSafetyBody}</p></Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t.sxAddTitle}>
          <p className="mb-2 text-sm text-muted">{t.sxAddLead}</p>
          <ul className="list-disc space-y-1 ps-5">{ADDONS.map((a) => <li key={a}>{t[`sxAdd_${a}`]}</li>)}</ul>
        </Card>
        <Card title={t.sxTermsTitle}>
          <ul className="list-disc space-y-1 ps-5">{[t.sxTerm1, t.sxTerm2, t.sxTerm3, t.sxTerm4].map((x) => <li key={x}>{x}</li>)}</ul>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href="/for-offices#pilot" className={cx(buttonClass(), "jk-cta jk-cta-green !rounded-full")}>{t.sxCtaPilot}</Link>
        <Link href="/for-offices" className={link}>{t.footForOffices}</Link>
        <Link href="/funding" className={link}>{t.footFunding}</Link>
      </div>
    </div>
  );
}
