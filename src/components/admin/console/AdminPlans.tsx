"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import ConfirmAction from "@/components/ui/ConfirmAction";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { isIsoDate } from "@/lib/admin-console-api";
import { ApiError } from "@/lib/api-client";
import { fmtDay } from "@/lib/format";
import { SUB_STATUSES, fetchSubscriptions, removeSubscription, saveSubscription, type SubStatus, type Subscription, type SubscriptionInput } from "@/lib/plan-api";
import { featureName } from "@/lib/plan-labels";
import { ADDON_FEATURES, PLANS, PLAN_KEYS, type PlanKey } from "@/lib/plans";
import { money } from "@/lib/price-text";

/** Assign plans to offices (BM-2). The list price is filled in as a start; the agreed price is what is saved. No payment happens here. */
export function PlansPanel() {
  return <QueryProvider><Inner /></QueryProvider>;
}

const listPrice = (plan: PlanKey) => String(PLANS.find((p) => p.key === plan)?.bdt?.[0] ?? 0);
const blank = (): SubscriptionInput => ({ constituency: "", plan: "union", status: "trial", starts_on: new Date().toISOString().slice(0, 10), ends_on: "", price_bdt: "0", addons: [], note: "" });
export const subscriptionOk = (v: SubscriptionInput) =>
  /^[a-z0-9-]{2,60}$/.test(v.constituency.trim()) && isIsoDate(v.starts_on) && (!v.ends_on || (isIsoDate(v.ends_on) && v.ends_on >= v.starts_on)) && /^\d{0,8}$/.test(v.price_bdt);

function Inner() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "subscriptions"], queryFn: fetchSubscriptions });
  const [v, setV] = useState<SubscriptionInput>(blank);
  const [bad, setBad] = useState(false);
  const done = () => { toast("success", t.acDone); void qc.invalidateQueries({ queryKey: ["admin", "subscriptions"] }); };
  const failed = (e: unknown) => toast("error", e instanceof ApiError && (e.status === 404 || e.status === 422) ? t.plnBadInput : t.acFailed);
  const save = useMutation({ mutationFn: saveSubscription, onSuccess: () => { setV(blank()); done(); }, onError: failed });
  const drop = useMutation({ mutationFn: removeSubscription, onSuccess: done, onError: failed });
  const edit = (s: Subscription) => setV({ constituency: s.constituency, plan: s.plan, status: s.status, starts_on: s.starts_on, ends_on: s.ends_on ?? "", price_bdt: String(s.price_bdt), addons: s.addons, note: s.note ?? "" });

  if (q.isPending) return <p role="status" className="text-muted">{t.apLoading}</p>;
  if (q.isError) {
    const gone = q.error instanceof ApiError && q.error.code === "unavailable";
    return (
      <div role="alert" className="space-y-2 rounded-xl border border-danger bg-white p-3">
        <p>{gone ? t.plnUnavailable : t.acFailed}</p>
        <Button variant="secondary" onClick={() => void q.refetch()}>{t.apRetry}</Button>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      {q.data.length === 0 ? <p className="rounded-xl border border-line bg-white p-3 text-muted">{t.plnAdminEmpty}</p> : (
        <ul className="space-y-3">
          {q.data.map((s) => (
            <li key={s.constituency} className="jk-card space-y-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">{lang === "bn" ? s.name_bn : s.name_en}</h2>
                <Badge tone={s.status === "active" || s.status === "trial" ? "success" : "warning"}>{t[`plnStatus_${s.status}`]}</Badge>
              </div>
              <p>{t[`sxPlan_${s.plan}`]} · {s.price_bdt ? t.sxPrAmount.replace("{bdt}", money(s.price_bdt, lang)) : t.plnFree}</p>
              <p className="text-sm text-muted">{fmtDay(s.starts_on, lang)} – {s.ends_on ? fmtDay(s.ends_on, lang) : t.plnOpenEnd}</p>
              {s.addons.length > 0 && <p className="text-sm">{s.addons.map((a) => featureName(t, a)).join(", ")}</p>}
              {s.note && <p className="text-sm text-muted">{s.note}</p>}
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => edit(s)}>{t.plnEdit}</Button>
                <ConfirmAction label={t.plnRemove} body={t.plnRemoveAsk} variant="danger" loading={drop.isPending} onConfirm={() => drop.mutateAsync(s.constituency)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <form noValidate className="jk-card space-y-4 p-4 sm:p-5" onSubmit={(e) => { e.preventDefault(); const ok = subscriptionOk(v); setBad(!ok); if (ok) save.mutate(v); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t.plnArea} value={v.constituency} maxLength={60} autoComplete="off" onChange={(e) => setV({ ...v, constituency: e.target.value })} />
          <Select label={t.plnPlan} value={v.plan} options={PLAN_KEYS.map((k) => ({ value: k, label: t[`sxPlan_${k}`] }))}
            onChange={(e) => { const plan = e.target.value as PlanKey; setV({ ...v, plan, price_bdt: v.status === "trial" ? "0" : listPrice(plan) }); }} />
          <Select label={t.plnStatus} value={v.status} options={SUB_STATUSES.map((s) => ({ value: s, label: t[`plnStatus_${s}`] }))}
            onChange={(e) => { const status = e.target.value as SubStatus; setV({ ...v, status, price_bdt: status === "trial" ? "0" : v.price_bdt === "0" ? listPrice(v.plan) : v.price_bdt }); }} />
          <Input label={t.plnPriceField} inputMode="numeric" value={v.price_bdt} maxLength={8} onChange={(e) => setV({ ...v, price_bdt: e.target.value })} />
          <Input label={t.plnStarts} type="date" value={v.starts_on} onChange={(e) => setV({ ...v, starts_on: e.target.value })} />
          <Input label={t.plnEnds} type="date" optional value={v.ends_on} onChange={(e) => setV({ ...v, ends_on: e.target.value })} />
        </div>
        <fieldset>
          <legend className="font-medium">{t.plnAddons}</legend>
          {ADDON_FEATURES.map((a) => (
            <Checkbox key={a} label={featureName(t, a)} checked={v.addons.includes(a)} onChange={(e) => setV({ ...v, addons: e.target.checked ? [...v.addons, a] : v.addons.filter((x) => x !== a) })} />
          ))}
        </fieldset>
        <Input label={t.plnNote} optional value={v.note} maxLength={500} onChange={(e) => setV({ ...v, note: e.target.value })} />
        {bad && <p role="alert" className="text-danger">{t.plnBadInput}</p>}
        <Button type="submit" loading={save.isPending}>{t.plnSave}</Button>
      </form>
    </div>
  );
}
