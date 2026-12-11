"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { money } from "@/lib/price-text";
import { directCostBdt, marginBdt, monthlyFee, thisMonth, unpricedCount, type OfficeUsage } from "@/lib/usage";
import { fetchAllUsage } from "@/lib/usage-api";

/** Cost to serve each office against what its plan brings in (BM-3). Direct costs only: AI calls and messages. */
export default function AdminUsage() {
  return <QueryProvider><Inner /></QueryProvider>;
}

function Inner() {
  const t = useT();
  const [month, setMonth] = useState(() => thisMonth());
  const valid = /^20\d\d-(0[1-9]|1[0-2])$/.test(month);
  const q = useQuery({ queryKey: ["admin", "usage", month], queryFn: () => fetchAllUsage(month), enabled: valid });
  return (
    <Card title={t.usgAdTitle} headingAs="h2">
      <p className="mb-3 text-muted">{t.usgAdLead}</p>
      <div className="mb-3 max-w-52"><Input label={t.usgMonth} type="month" value={month} min="2026-01" max={thisMonth()} onChange={(e) => setMonth(e.target.value)} /></div>
      {valid && q.isPending && <p role="status" className="text-muted">{t.apLoading}</p>}
      {q.isError && (
        <div role="alert" className="space-y-2 rounded-xl border border-danger bg-white p-3">
          <p>{q.error instanceof ApiError && q.error.code === "unavailable" ? t.usgUnavailable : t.acFailed}</p>
          <Button variant="secondary" onClick={() => void q.refetch()}>{t.apRetry}</Button>
        </div>
      )}
      {q.data && (q.data.offices.length === 0 ? <EmptyState variant="empty" title={t.usgAdEmptyTitle} body={t.usgAdEmpty} /> : <UsageTable offices={q.data.offices} />)}
    </Card>
  );
}

export function UsageTable({ offices }: { offices: OfficeUsage[] }) {
  const t = useT();
  const lang = useLang();
  const unpriced = offices.reduce((n, o) => n + unpricedCount(o.usage), 0);
  const taka = (n: number) => t.sxPrAmount.replace("{bdt}", money(n, lang));
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t.usgAdTitle}>
        <table className="w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="border-b border-civic/20 text-start">
              {[t.usgAdOffice, t.usgPlan, t.usgReports, t.usgFee, t.usgAdCost, t.usgAdMargin].map((h) => <th key={h} scope="col" className="p-2 text-start font-semibold">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {offices.map((o) => (
              <tr key={o.constituency} className="border-b border-civic/10">
                <th scope="row" className="p-2 text-start font-medium">{lang === "bn" ? o.name_bn : o.name_en}</th>
                <td className="p-2">{o.plan ? t[`sxPlan_${o.plan.plan}`] : t.usgAdNoPlan}</td>
                <td className="p-2 tabular-nums">{money(o.usage.reports, lang)}</td>
                <td className="p-2 tabular-nums">{taka(monthlyFee(o.plan))}</td>
                <td className="p-2 tabular-nums">{taka(directCostBdt(o.usage))}</td>
                <td className={`p-2 font-semibold tabular-nums ${marginBdt(o) < 0 ? "text-danger" : ""}`}>{taka(marginBdt(o))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {unpriced > 0 && <p role="note" className="text-sm">{t.usgAdUnpriced.replace("{n}", money(unpriced, lang))}</p>}
    </div>
  );
}
