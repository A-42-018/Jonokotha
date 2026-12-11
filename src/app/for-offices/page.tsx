import type { Metadata } from "next";
import Link from "next/link";
import PilotRequestForm from "@/components/sales/PilotRequestForm";
import SavingsEstimator from "@/components/sales/SavingsEstimator";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { cx } from "@/components/ui/cx";
import { dict, getLang } from "@/lib/i18n";
import { SUPPORT_EMAIL } from "@/lib/legal";
import { PLAN_KEYS } from "@/lib/plans";

export async function generateMetadata(): Promise<Metadata> {
  return { title: dict[await getLang()].sxFoTitle };
}

const link = "inline-flex min-h-11 items-center text-civic underline";

/**
 * For offices (BM-4): what each kind of office gets, a table from need to something the visitor can check themselves,
 * a time estimate from their own numbers, and a request for a free pilot. It claims no customer.
 */
export default async function ForOffices() {
  const t = dict[await getLang()];
  const rows = [
    { need: t.sxNeed1, does: t.sxDoes1, href: "/demo", check: t.sxCheckDemo },
    { need: t.sxNeed2, does: t.sxDoes2, href: "/demo", check: t.sxCheckDemo },
    { need: t.sxNeed3, does: t.sxDoes3, href: "/demo", check: t.sxCheckDemo },
    { need: t.sxNeed4, does: t.sxDoes4, href: "/results", check: t.sxCheckResults },
    { need: t.sxNeed5, does: t.sxDoes5, href: "/funding", check: t.sxCheckFunding },
  ];
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <h1 className="jk-h1">{t.sxFoTitle}</h1>
        <p className="text-muted">{t.sxFoLead}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <a href="#pilot" className={cx(buttonClass(), "jk-cta jk-cta-green !rounded-full")}>{t.sxCtaPilot}</a>
          <Link href="/demo" className={cx(buttonClass({ variant: "secondary" }), "!rounded-full")}>{t.sxFoDemo}</Link>
          <Link href="/pricing" className={link}>{t.sxCtaPrices}</Link>
        </div>
        <p className="text-sm text-muted">{t.sxFoDemoNote}</p>
      </div>
      <p role="note" className="rounded-2xl border border-amber/60 bg-amber/10 p-4">{t.sxFoNoPilot}</p>

      <section aria-labelledby="who" className="space-y-3">
        <h2 id="who" className="jk-h2">{t.sxFoWhoTitle}</h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {PLAN_KEYS.map((k) => (
            <Card as="li" key={k} headingAs="h3" title={t[`sxPlan_${k}`]}><p>{t[`sxFoWho_${k}`]}</p></Card>
          ))}
        </ul>
      </section>

      <Card title={t.sxFoProofTitle}>
        {/* A table on wide screens; on a phone each row stacks, so nothing scrolls sideways. */}
        <div className="hidden grid-cols-[1fr_1.5fr_max-content] gap-x-4 border-b border-slate-200 pb-2 font-semibold sm:grid" aria-hidden="true">
          <span>{t.sxFoNeed}</span><span>{t.sxFoDoes}</span><span>{t.sxFoCheck}</span>
        </div>
        <ul>
          {rows.map((r) => (
            <li key={r.need} className="grid gap-x-4 gap-y-1 border-b border-slate-100 py-3 last:border-0 sm:grid-cols-[1fr_1.5fr_max-content] sm:items-center">
              <p className="font-semibold">{r.need}</p>
              <p>{r.does}</p>
              <p><Link href={r.href} className={link}>{r.check}</Link></p>
            </li>
          ))}
        </ul>
      </Card>

      <SavingsEstimator />
      <PilotRequestForm supportEmail={SUPPORT_EMAIL} />
    </div>
  );
}
