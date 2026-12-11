"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { money } from "@/lib/price-text";
import { megabytes, monthlyFee, thisMonth, type Statement } from "@/lib/usage";
import { fetchStatement } from "@/lib/usage-api";

/** The pro-forma monthly statement (BM-3): the plan fee and what was used. It is not a bill; no payment is collected anywhere. Prints on one page. */
export default function MonthlyStatement({ constituency }: { constituency: string }) {
  return <QueryProvider><Inner constituency={constituency} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const [month, setMonth] = useState(() => thisMonth());
  const valid = /^20\d\d-(0[1-9]|1[0-2])$/.test(month);
  const q = useQuery({ queryKey: ["office", "statement", constituency, month], queryFn: () => fetchStatement(constituency, month), enabled: valid });

  return (
    <div className="jk-print-page space-y-3">
      <div className="jk-no-print flex flex-wrap items-end gap-3">
        <Input label={t.usgMonth} type="month" value={month} min="2026-01" max={thisMonth()} onChange={(e) => setMonth(e.target.value)} />
        <Button variant="secondary" onClick={() => window.print()} disabled={!q.data}>{t.usgPrint}</Button>
      </div>
      {valid && q.isPending && <p role="status" className="text-muted">{t.apLoading}</p>}
      {q.isError && (
        <div role="alert" className="space-y-2 rounded-xl border border-danger bg-white p-3">
          <p>{q.error instanceof ApiError && q.error.code === "unavailable" ? t.usgUnavailable : t.acFailed}</p>
          <Button variant="secondary" onClick={() => void q.refetch()}>{t.apRetry}</Button>
        </div>
      )}
      {q.data && <Sheet s={q.data} />}
    </div>
  );
}

export function Sheet({ s }: { s: Statement }) {
  const t = useT();
  const lang = useLang();
  const u = s.usage;
  const empty = !u.reports && !u.ai.runs && !u.sms.segments && !u.whatsapp.segments && !Number(u.storage.total_bytes);
  const rows: [string, number][] = [
    [t.usgReports, u.reports], [t.usgAiRuns, u.ai.runs], [t.usgSms, u.sms.segments], [t.usgWhatsapp, u.whatsapp.segments],
    [t.usgStorageAdded, megabytes(u.storage.added_bytes)], [t.usgStorageTotal, megabytes(u.storage.total_bytes)],
  ];
  const monthName = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${s.month}T00:00:00Z`));
  return (
    <div className="space-y-3">
      <p role="note" className="rounded-xl border border-amber/60 bg-amber/10 p-3 font-medium">{t.usgProForma}</p>
      <section className="jk-card space-y-3 p-4 sm:p-5">
        <h2 className="jk-h3">{lang === "bn" ? s.name_bn : s.name_en} · {monthName}</h2>
        <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_1fr]">
          <dt className="font-medium">{t.usgPlan}</dt>
          <dd>{s.plan ? `${t[`sxPlan_${s.plan.plan}`]} · ${t[`plnStatus_${s.plan.status}`]}` : t.usgNoPlan}</dd>
          <dt className="font-medium">{t.usgFee}</dt>
          <dd>{monthlyFee(s.plan) ? t.sxPrAmount.replace("{bdt}", money(monthlyFee(s.plan), lang)) : t.usgNothingCharged}</dd>
        </dl>
      </section>
      {empty ? <EmptyState variant="officeEmpty" title={t.usgEmptyTitle} body={t.usgEmpty} /> : (
        <section className="jk-card space-y-2 p-4 sm:p-5">
          <h2 className="jk-h3">{t.usgUsed}</h2>
          <table className="w-full text-start">
            <tbody>
              {rows.map(([name, n]) => (
                <tr key={name} className="border-b border-civic/10 last:border-0">
                  <th scope="row" className="py-2 pe-3 text-start font-normal">{name}</th>
                  <td className="py-2 text-end font-semibold tabular-nums">{money(n, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <p className="text-sm text-muted">{t.usgLimits}</p>
    </div>
  );
}
