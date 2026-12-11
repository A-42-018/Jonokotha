"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Table from "@/components/ui/Table";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { LINES, MANUAL_METRICS, SITE_STATUSES, checkBudget, checkCost, checkManualKpi, checkSite, fetchKpiBaselines, fetchPilot, kpiAreaOk, publishKpi, saveBudget, saveCost, saveManualKpi, saveSite, withdrawKpi, type KpiRow, type ManualMetric, type ManualProblem, type PilotSite, type SiteStatus } from "@/lib/admin-pilot-api";
import { fetchCategories } from "@/lib/admin-panels-api";
import { isIsoDate } from "@/lib/admin-console-api";
import { ApiError } from "@/lib/api-client";
import { fmtDate, fmtNum } from "@/lib/format";
import type { Dict } from "@/lib/i18n";

// WP 16 (c). Nothing on these screens is made up: an empty list says "no data yet", a number comes from the server, money is US dollars as entered.
const wrap = (children: React.ReactNode) => <QueryProvider>{children}</QueryProvider>;
const get = (t: Dict, k: string) => (t as unknown as Record<string, string>)[k] ?? k;
const usd = (n: number, lang: "bn" | "en") => `$${fmtNum(n, lang)}`;
const thisMonth = () => `${new Date().toISOString().slice(0, 7)}-01`;

function failText(t: Dict, e: unknown) {
  if (e instanceof ApiError && e.isNetwork) return t.acOffline;
  if (e instanceof ApiError && e.status === 403) return t.acNoAccess;
  if (e instanceof ApiError && e.status === 404) return t.plNotFound;
  if (e instanceof ApiError && e.status === 422) return t.plRefused;
  return t.acFailed;
}
function LoadState({ q, t }: { q: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }; t: Dict }) {
  if (q.isPending) return <p role="status" className="text-muted">{t.apLoading}</p>;
  if (q.isError) return (
    <div role="alert" className="space-y-2 rounded-xl border border-danger bg-white p-3">
      <p>{failText(t, q.error)}</p>
      <Button variant="secondary" onClick={() => void q.refetch()}>{t.apRetry}</Button>
    </div>
  );
  return null;
}
const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-xl border border-line bg-white p-3 text-muted">{children}</p>;

// ---- Pilot sites and costs share one read, so one panel ----
export function PilotPanel() { return wrap(<PilotInner />); }
function PilotInner() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const [month, setMonth] = useState("");
  const pilot = useQuery({ queryKey: ["admin", "pilot", month], queryFn: () => fetchPilot(month) });
  const cats = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin", "pilot"] });
  const ok = () => { toast("success", t.acDone); refresh(); };
  const bad = (e: unknown) => toast("error", failText(t, e));

  // site form
  const [s, setS] = useState({ constituency: "", status: "planning" as SiteStatus, categories: [] as string[], support: "", escalation: "", verified: "", starts: "", notes: "" });
  const [sShown, setSShown] = useState(false);
  const sProb = checkSite(s);
  const site = useMutation({ mutationFn: () => saveSite(s), onSuccess: ok, onError: bad });
  // budget form
  const [b, setB] = useState({ line: "hosting_app", amount: "", basis: "" });
  const [bShown, setBShown] = useState(false);
  const bProb = checkBudget(b);
  const budget = useMutation({ mutationFn: () => saveBudget(b.line, b.amount, b.basis), onSuccess: ok, onError: bad });
  // cost form
  const [c, setC] = useState({ month: thisMonth(), line: "hosting_app", amount: "", note: "", ref: "" });
  const [cShown, setCShown] = useState(false);
  const cProb = checkCost(c);
  const cost = useMutation({ mutationFn: () => saveCost(c), onSuccess: () => { ok(); setC({ ...c, amount: "", note: "", ref: "" }); setCShown(false); }, onError: bad });

  const lineName = (l: string) => get(t, `plLine_${l}`);
  const r = pilot.data?.cost_report;
  const toggleCat = (slug: string) => setS({ ...s, categories: s.categories.includes(slug) ? s.categories.filter((x) => x !== slug) : [...s.categories, slug] });
  return (
    <div className="space-y-6">
      <section aria-labelledby="pl-sites-h" className="space-y-3">
        <h2 id="pl-sites-h" className="jk-h2">{t.plSitesTitle}</h2>
        <p className="text-sm text-muted">{t.plSitesNote}</p>
        <LoadState q={pilot} t={t} />
        {pilot.data && (
          <Table<PilotSite>
            caption={t.plSitesTitle}
            rows={pilot.data.sites}
            rowKey={(x) => x.constituency ?? ""}
            empty={<Empty>{t.plSitesEmpty}</Empty>}
            columns={[
              { key: "a", header: t.plArea, primary: true, cell: (x) => <code dir="ltr">{x.constituency}</code> },
              { key: "s", header: t.apState, cell: (x) => <Badge tone={x.status === "live" ? "success" : "neutral"}>{get(t, `plSite_${x.status}`)}</Badge> },
              { key: "c", header: t.plCats, cell: (x) => x.categories.length ? x.categories.join(", ") : "—" },
              { key: "v", header: t.plVerified, nowrap: true, cell: (x) => x.office_verified_at ? fmtDate(x.office_verified_at, lang) : t.plNotVerified },
            ]}
          />
        )}
        <form onSubmit={(e) => { e.preventDefault(); setSShown(true); if (sProb.length === 0) site.mutate(); }} noValidate className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-labelledby="pl-site-form-h">
          <h3 id="pl-site-form-h" className="text-lg font-semibold">{t.plSiteForm}</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <Input label={t.plAreaKey} dir="ltr" value={s.constituency} error={sShown && sProb.includes("area") ? t.plBadArea : undefined} onChange={(e) => setS({ ...s, constituency: e.target.value })} />
            <Select label={t.apState} value={s.status} onChange={(e) => setS({ ...s, status: e.target.value as SiteStatus })} options={SITE_STATUSES.map((v) => ({ value: v, label: get(t, `plSite_${v}`) }))} />
            <Input label={t.plSupport} value={s.support} onChange={(e) => setS({ ...s, support: e.target.value })} />
            <Input label={t.plEscalation} value={s.escalation} onChange={(e) => setS({ ...s, escalation: e.target.value })} />
            <Input label={t.plVerified} hint={t.acSrcDateHint} dir="ltr" value={s.verified} error={sShown && sProb.includes("verified") ? t.acBp_date : undefined} onChange={(e) => setS({ ...s, verified: e.target.value })} />
            <Input label={t.plStarts} hint={t.acSrcDateHint} dir="ltr" value={s.starts} error={sShown && sProb.includes("starts") ? t.acBp_date : undefined} onChange={(e) => setS({ ...s, starts: e.target.value })} />
          </div>
          <fieldset className="space-y-2">
            <legend className="font-medium">{t.plCats}</legend>
            {cats.data ? (
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {cats.data.filter((x) => x.is_active).slice(0, 40).map((x) => (
                  <label key={x.slug} className="inline-flex min-h-11 items-center gap-2">
                    <input type="checkbox" checked={s.categories.includes(x.slug)} onChange={() => toggleCat(x.slug)} />
                    {lang === "bn" ? x.name_bn : x.name_en}
                  </label>
                ))}
              </div>
            ) : <p className="text-sm text-muted">{t.apLoading}</p>}
          </fieldset>
          <Textarea label={t.apNote} rows={2} maxLength={1000} value={s.notes} onChange={(e) => setS({ ...s, notes: e.target.value })} />
          {sShown && sProb.includes("live") && <p role="alert" className="text-danger">{t.plLiveRule}</p>}
          <Button type="submit" loading={site.isPending}>{t.acUserSave}</Button>
          <p className="text-sm text-muted">{t.acAudited}</p>
        </form>
      </section>

      <section aria-labelledby="pl-cost-h" className="space-y-3">
        <h2 id="pl-cost-h" className="jk-h2">{t.plCostTitle}</h2>
        <p className="text-sm text-muted">{t.plCostNote}</p>
        <Input label={t.plMonth} hint={t.plMonthHint} dir="ltr" value={month} error={month && !isIsoDate(month) ? t.acBp_date : undefined} onChange={(e) => setMonth(e.target.value.trim())} />
        {r && (
          <>
            <p role="status">{t.plReportFor} {fmtDate(r.month, lang)} · {t.plSitesActive} {fmtNum(r.active_pilot_sites, lang)}</p>
            <Table<(typeof r.lines)[number]>
              caption={t.plCostTitle}
              rows={r.lines}
              rowKey={(x) => x.line}
              empty={<Empty>{t.plBudgetEmpty}</Empty>}
              columns={[
                { key: "l", header: t.plLine, primary: true, cell: (x) => lineName(x.line) },
                { key: "b", header: t.plBudget, align: "end", cell: (x) => usd(x.budget_usd, lang) },
                { key: "a", header: t.plActual, align: "end", cell: (x) => usd(x.actual_usd, lang) },
                { key: "v", header: t.plVariance, cell: (x) => x.over_budget ? <Badge tone="danger" icon="!">{t.plOver} {usd(x.variance_usd, lang)}</Badge> : <Badge tone="success" icon="✓">{t.plWithin}</Badge> },
              ]}
            />
            {r.lines.length > 0 && (
              <p>{t.plTotal}: {usd(r.total_actual_usd, lang)} / {usd(r.total_budget_usd, lang)}{r.actual_per_site_usd !== null && <> · {t.plPerSite}: {usd(r.actual_per_site_usd, lang)}</>}</p>
            )}
            {r.unbudgeted_lines.length > 0 && <p role="alert" className="text-danger">{t.plUnbudgeted} {r.unbudgeted_lines.map(lineName).join(", ")}</p>}
          </>
        )}
        <p className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">{t.plCostBasis}</p>
        <form onSubmit={(e) => { e.preventDefault(); setBShown(true); if (bProb.length === 0) budget.mutate(); }} noValidate className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-labelledby="pl-budget-h">
          <h3 id="pl-budget-h" className="text-lg font-semibold">{t.plBudgetForm}</h3>
          <div className="grid gap-3 md:grid-cols-3">
            <Select label={t.plLine} value={b.line} onChange={(e) => setB({ ...b, line: e.target.value })} options={LINES.map((v) => ({ value: v, label: lineName(v) }))} />
            <Input label={t.plMonthlyUsd} inputMode="decimal" dir="ltr" value={b.amount} error={bShown && bProb.includes("amount") ? t.plBadAmount : undefined} onChange={(e) => setB({ ...b, amount: e.target.value })} />
            <Input label={t.plBasis} hint={t.plBasisHint} value={b.basis} error={bShown && bProb.includes("basis") ? t.plBadBasis : undefined} onChange={(e) => setB({ ...b, basis: e.target.value })} />
          </div>
          <Button type="submit" loading={budget.isPending}>{t.acUserSave}</Button>
          <p className="text-sm text-muted">{t.acAudited}</p>
        </form>
        <form onSubmit={(e) => { e.preventDefault(); setCShown(true); if (cProb.length === 0) cost.mutate(); }} noValidate className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-labelledby="pl-entry-h">
          <h3 id="pl-entry-h" className="text-lg font-semibold">{t.plCostForm}</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <Input label={t.plMonth} hint={t.plMonthHint} dir="ltr" value={c.month} error={cShown && cProb.includes("month") ? t.acBp_date : undefined} onChange={(e) => setC({ ...c, month: e.target.value })} />
            <Select label={t.plLine} value={c.line} onChange={(e) => setC({ ...c, line: e.target.value })} options={LINES.map((v) => ({ value: v, label: lineName(v) }))} />
            <Input label={t.plAmountUsd} inputMode="decimal" dir="ltr" value={c.amount} error={cShown && cProb.includes("amount") ? t.plBadAmount : undefined} onChange={(e) => setC({ ...c, amount: e.target.value })} />
            <Input label={t.plInvoice} hint={t.plInvoiceHint} dir="ltr" value={c.ref} maxLength={120} onChange={(e) => setC({ ...c, ref: e.target.value })} />
          </div>
          <Input label={t.apNote} value={c.note} maxLength={300} onChange={(e) => setC({ ...c, note: e.target.value })} />
          <Button type="submit" loading={cost.isPending}>{t.plRecord}</Button>
          <p className="text-sm text-muted">{t.acAudited}</p>
        </form>
      </section>
    </div>
  );
}

// ---- KPI baselines: drafts are listed per area, nothing is public until an admin publishes ----
export function KpiBaselinePanel() { return wrap(<KpiBaselineInner />); }
function KpiBaselineInner() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const [area, setArea] = useState("");
  const [asked, setAsked] = useState("");
  const [short, setShort] = useState(false);
  const [ask, setAsk] = useState<{ kind: "publish" | "withdraw"; end: string } | null>(null);
  const [reason, setReason] = useState("");
  const list = useQuery({ queryKey: ["admin", "kpi-baselines", asked], queryFn: () => fetchKpiBaselines(asked), enabled: asked !== "", retry: false });
  const done = () => { toast("success", t.acDone); setAsk(null); setReason(""); void qc.invalidateQueries({ queryKey: ["admin", "kpi-baselines"] }); };
  const act = useMutation({
    mutationFn: (a: { kind: "publish" | "withdraw"; end: string }) => a.kind === "publish" ? publishKpi(asked, a.end) : withdrawKpi(asked, a.end, reason),
    onSuccess: done, onError: (e) => { toast("error", failText(t, e)); setAsk(null); },
  });
  const rows = list.data ?? [];
  const ends = [...new Set(rows.map((r) => r.period_end))].sort().reverse();
  return (
    <section aria-labelledby="kb-h" className="space-y-3">
      <h2 id="kb-h" className="jk-h2">{t.kbTitle}</h2>
      <p className="text-sm text-muted">{t.kbNote}</p>
      <form onSubmit={(e) => { e.preventDefault(); const ok = kpiAreaOk(area); setShort(!ok); if (ok) { setAsked(area.trim()); setAsk(null); } }} noValidate className="flex flex-wrap items-end gap-3">
        <Input label={t.plAreaKey} dir="ltr" value={area} error={short ? t.plBadArea : undefined} onChange={(e) => setArea(e.target.value)} />
        <Button type="submit" loading={list.isFetching}>{t.arFind}</Button>
      </form>
      {asked && <LoadState q={list} t={t} />}
      {list.data && (
        <>
          <Table<KpiRow>
            caption={t.kbTitle}
            rows={rows}
            rowKey={(r) => `${r.metric_key}-${r.period_end}-${r.source}-${r.status}`}
            empty={<Empty>{t.kbEmpty}</Empty>}
            columns={[
              { key: "m", header: t.kbMetric, primary: true, cell: (r) => <code dir="ltr">{r.metric_key}</code> },
              { key: "v", header: t.kbValue, align: "end", cell: (r) => r.suppressed || r.value === null ? t.kbHidden : fmtNum(r.value, lang) },
              { key: "n", header: t.kbN, align: "end", cell: (r) => r.suppressed || r.n === null ? "—" : fmtNum(r.n, lang) },
              { key: "p", header: t.kbPeriod, nowrap: true, cell: (r) => `${fmtDate(r.period_start, lang)} – ${fmtDate(r.period_end, lang)}` },
              { key: "o", header: t.kbSource, cell: (r) => get(t, `kbSrc_${r.source}`) },
              { key: "s", header: t.apState, cell: (r) => <Badge tone={r.status === "published" ? "success" : r.status === "withdrawn" ? "danger" : "neutral"}>{get(t, `kbSt_${r.status}`)}</Badge> },
              { key: "d", header: t.kbDef, cell: (r) => <span lang="en" className="text-xs text-muted">{r.definition}</span> },
            ]}
          />
          {ends.length > 0 && (
            <div className="space-y-2">
              {ends.map((end) => (
                <div key={end} className="flex flex-wrap items-center gap-2">
                  <span>{fmtDate(end, lang)}</span>
                  <Button variant="secondary" type="button" onClick={() => setAsk({ kind: "publish", end })}>{t.kbPublish}</Button>
                  <Button variant="secondary" type="button" onClick={() => setAsk({ kind: "withdraw", end })}>{t.kbWithdraw}</Button>
                </div>
              ))}
            </div>
          )}
          {ask && (
            <div role="group" aria-label={get(t, `kbConfirm_${ask.kind}`)} className="space-y-2 rounded-xl border border-line bg-white p-3">
              <p>{get(t, `kbConfirm_${ask.kind}`)}</p>
              {ask.kind === "withdraw" && <Input label={t.kbReason} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} error={reason.trim().length > 0 && reason.trim().length < 5 ? t.kbBadReason : undefined} />}
              <div className="flex flex-wrap gap-2">
                <Button variant="danger" type="button" loading={act.isPending} onClick={() => { if (ask.kind === "withdraw" && reason.trim().length < 5) return; act.mutate(ask); }}>{t.apConfirm}</Button>
                <Button variant="secondary" type="button" onClick={() => setAsk(null)}>{t.apCancel}</Button>
              </div>
            </div>
          )}
        </>
      )}
      <ManualKpiForm area={asked} onSaved={() => void qc.invalidateQueries({ queryKey: ["admin", "kpi-baselines"] })} />
      <p className="text-sm text-muted">{t.kbHow}</p>
    </section>
  );
}

/** A value measured by hand (webbook g-pilot). It goes in as a draft for the area already looked up; publishing stays a separate, confirmed step. */
function ManualKpiForm({ area, onSaved }: { area: string; onSaved: () => void }) {
  const t = useT();
  const toast = useToast();
  const blank = { metric: "citizen_satisfaction_pct" as ManualMetric, value: "", n: "", method: "", definition: "", start: "", end: "" };
  const [f, setF] = useState(blank);
  const [bad, setBad] = useState<ManualProblem[]>([]);
  const set = <K extends keyof typeof blank>(k: K, v: (typeof blank)[K]) => setF((o) => ({ ...o, [k]: v }));
  const err = (p: ManualProblem) => (bad.includes(p) ? get(t, `fpKmBad_${p}`) : undefined);
  const save = useMutation({
    mutationFn: () => saveManualKpi({ area, ...f }),
    onSuccess: (r) => { toast("success", r.suppressed ? `${t.fpKmSaved} ${t.fpKmHidden}` : t.fpKmSaved); setF(blank); onSaved(); },
    onError: (e) => toast("error", failText(t, e)),
  });
  return (
    <form aria-labelledby="km-h" noValidate className="space-y-3 rounded-2xl border border-line bg-white p-4"
      onSubmit={(e) => { e.preventDefault(); const p = checkManualKpi({ area, ...f }); setBad(p); if (p.length === 0) save.mutate(); }}>
      <h3 id="km-h" className="font-medium">{t.fpKmTitle}</h3>
      <p className="text-sm text-muted">{area ? t.fpKmLead : t.fpKmNeedArea}</p>
      {area && (
        <>
          <Select label={t.fpKmMetric} value={f.metric} onChange={(e) => set("metric", e.target.value as ManualMetric)} options={MANUAL_METRICS.map((m) => ({ value: m, label: get(t, `fpKmMetric_${m}`) }))} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label={t.fpKmValue} inputMode="decimal" dir="ltr" value={f.value} error={err("value")} onChange={(e) => set("value", e.target.value)} />
            <Input label={t.fpKmN} inputMode="numeric" dir="ltr" value={f.n} error={err("n")} onChange={(e) => set("n", e.target.value)} />
            <Input label={t.fpKmStart} dir="ltr" placeholder="2026-01-01" value={f.start} error={err("dates")} onChange={(e) => set("start", e.target.value)} />
            <Input label={t.fpKmEnd} dir="ltr" placeholder="2026-03-31" value={f.end} onChange={(e) => set("end", e.target.value)} />
          </div>
          <Textarea label={t.fpKmMethod} rows={2} maxLength={600} value={f.method} error={err("method")} onChange={(e) => set("method", e.target.value)} />
          <Textarea label={t.fpKmDefinition} rows={2} maxLength={600} value={f.definition} error={err("definition")} onChange={(e) => set("definition", e.target.value)} />
          {Number(f.n) >= 1 && Number(f.n) < 5 && <p className="text-sm text-muted">{t.fpKmHidden}</p>}
          <Button type="submit" loading={save.isPending}>{t.fpKmSave}</Button>
        </>
      )}
    </form>
  );
}
