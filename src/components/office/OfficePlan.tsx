"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { fmtDay } from "@/lib/format";
import { fetchMyPlan } from "@/lib/plan-api";
import { featureName } from "@/lib/plan-labels";
import { money } from "@/lib/price-text";

/** "Your plan" (BM-2): what this office is on and what it can use. Read-only; an administrator changes it. */
export default function OfficePlan({ constituency }: { constituency: string }) {
  return <QueryProvider><Inner constituency={constituency} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["office", "plan", constituency], queryFn: () => fetchMyPlan(constituency) });
  const prices = (
    <p className="flex flex-wrap gap-x-4">
      <Link href="/office/plan/statement" className="inline-flex min-h-11 items-center text-civic underline">{t.usgLink}</Link>
      <Link href="/pricing" className="inline-flex min-h-11 items-center text-civic underline">{t.sxCtaPrices}</Link>
    </p>
  );

  if (q.isPending) return <p role="status" className="text-muted">{t.apLoading}</p>;
  if (q.isError) {
    const gone = q.error instanceof ApiError && q.error.code === "unavailable";
    return (
      <div className="space-y-3">
        <div role="alert" className="space-y-2 rounded-xl border border-danger bg-white p-3">
          <p>{gone ? t.plnUnavailable : t.acFailed}</p>
          <Button variant="secondary" onClick={() => void q.refetch()}>{t.apRetry}</Button>
        </div>
        {prices}
      </div>
    );
  }
  const p = q.data;
  if (!p.assigned) return <div className="space-y-3"><EmptyState variant="officeEmpty" title={t.plnNoneTitle} body={t.plnNone} />{prices}</div>;
  const stopped = p.status === "paused" || p.status === "ended";
  const usable = stopped ? [] : [...p.features, ...p.addons];
  return (
    <div className="space-y-3">
      <section className="jk-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="jk-h3">{t[`sxPlan_${p.plan}`]}</h2>
          <Badge tone={stopped ? "warning" : "success"}>{t[`plnStatus_${p.status}`]}</Badge>
        </div>
        <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_1fr]">
          <dt className="font-medium">{t.plnPeriod}</dt><dd>{fmtDay(p.starts_on, lang)} – {p.ends_on ? fmtDay(p.ends_on, lang) : t.plnOpenEnd}</dd>
          <dt className="font-medium">{t.plnPrice}</dt><dd>{p.price_bdt ? t.sxPrAmount.replace("{bdt}", money(p.price_bdt, lang)) : t.plnFree}</dd>
        </dl>
        {stopped && <p role="note" className="rounded-xl border border-amber/60 bg-amber/10 p-3">{t.plnPausedNote}</p>}
      </section>
      <section className="jk-card space-y-2 p-4 sm:p-5">
        <h2 className="jk-h3">{t.plnIncluded}</h2>
        <p>{t.plnCoreAlways}</p>
        {usable.length > 0 && <ul className="list-disc space-y-1 ps-5">{usable.map((f) => <li key={f}>{featureName(t, f)}</li>)}</ul>}
      </section>
      <p className="text-sm text-muted">{t.plnNoPayment}</p>
      {prices}
    </div>
  );
}
