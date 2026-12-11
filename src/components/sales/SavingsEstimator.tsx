"use client";
import { useState } from "react";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { PLANS, type PlanKey } from "@/lib/plans";
import { money, priceText } from "@/lib/price-text";
import { estimateSavings, type SavingsInput } from "@/lib/savings";

/** Time saved a month, from the visitor's own numbers. Nothing is prefilled and nothing leaves the device. */
export default function SavingsEstimator() {
  const t = useT();
  const lang = useLang();
  const [v, setV] = useState<SavingsInput>({ reports: "", minutesNow: "", minutesWith: "", hourCost: "" });
  const [plan, setPlan] = useState<PlanKey>("union");
  const result = estimateSavings(v);
  const priced = PLANS.filter((p) => p.bdt);
  const chosen = PLANS.find((p) => p.key === plan)!;
  const field = (key: keyof SavingsInput, label: string, hint?: string, optional?: boolean) => (
    <Input label={label} hint={hint} optional={optional} inputMode="numeric" autoComplete="off" maxLength={9} value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
  );
  return (
    <section aria-labelledby="estimate" className="jk-card space-y-4 p-4 sm:p-6">
      <div className="space-y-1">
        <h2 id="estimate" className="jk-h2">{t.sxEsTitle}</h2>
        <p className="text-muted">{t.sxEsLead}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("reports", t.sxEsReports)}
        {field("minutesNow", t.sxEsNow, t.sxEsNowHint)}
        {field("minutesWith", t.sxEsWith, t.sxEsWithHint)}
        {field("hourCost", t.sxEsCost, undefined, true)}
        <Select label={t.sxEsPlan} value={plan} onChange={(e) => setPlan(e.target.value as PlanKey)} options={priced.map((p) => ({ value: p.key, label: t[`sxPlan_${p.key}`] }))} />
      </div>
      <div role="status" className="jk-sand space-y-1 rounded-xl p-4">
        {!result ? <p className="text-muted">{t.sxEsEmpty}</p> : (
          <>
            <p className="text-lg font-bold">{result.hours > 0 ? t.sxEsHours.replace("{h}", money(result.hours, lang)) : t.sxEsNone}</p>
            {result.hours > 0 && result.bdt !== null && <p>{t.sxEsValue.replace("{v}", money(result.bdt, lang))}</p>}
            <p>{t.sxEsVsPlan.replace("{p}", chosen.bdt!.map((n) => money(n, lang)).join("–"))}</p>
            <p className="text-sm text-muted">{priceText(chosen, t, lang).usd}</p>
          </>
        )}
      </div>
      <p className="text-sm text-muted">{t.sxEsHow}</p>
    </section>
  );
}
