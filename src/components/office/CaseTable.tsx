"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import StatusChip from "@/components/ui/StatusChip";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useLocalValue } from "@/components/ui/useLocalValue";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDate } from "@/lib/format";
import { ApiError } from "@/lib/api-client";
import { assignTo, fetchMyId } from "@/lib/office-api";
import { casesToCsv, filterCases, NO_CASE_FILTER, type CaseFilter } from "@/lib/office";
import { CATEGORIES } from "@/lib/categories";
import { NO_SIGNALS, SORT_MODES, sortRows, type QueueSignals, type SortMode } from "@/lib/office-queue";
import type { AiPriority, AiSortRun } from "@/lib/ai-sort";
import { isCritical } from "@/lib/ai-sort";
import { detectEmergency } from "@/lib/emergency";
import AiSortBar from "./AiSortBar";
import AiPriorityCell from "./AiPriorityCell";
import { PriorityCell, TimerCell } from "./QueueCells";
import { type CaseRecord, type Status } from "@/lib/types";

const STATUSES: Status[] = ["received", "acknowledged", "referred", "resolved"];
const FILTERS_KEY = "jonokotha:office-filters:v1";
type Saved = { name: string; f: CaseFilter };
const NO_SAVED: Saved[] = [];
const NO_ASSIGN: Record<string, string> = {};
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";

/**
 * Staff case table: filters, saved filters, ordering, bulk assign with confirmation, CSV export. Staff-only page (guardStaff).
 * `signals` (WP 15 a) adds the suggested priority from the WP 4 rules, the reply-time goal of each case and the "again" and nudge flags.
 * Without it (or where a part is missing) the columns say "not rated" or "no goal set"; nothing is guessed.
 * `aiSort` adds the "sort the problems with AI" button. Nothing is sent to a model until a person presses it.
 */
export default function CaseTable({ cases, signals: given = NO_SIGNALS, now, aiSort }: { cases: CaseRecord[]; signals?: QueueSignals; now?: number; aiSort?: { constituency: string; canSort: boolean; canDecide: boolean } }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const [f, setF] = useState<CaseFilter>(NO_CASE_FILTER);
  const [saved, setSaved] = useLocalValue(FILTERS_KEY, NO_SAVED);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const [dlg, setDlg] = useState(false);
  const [sort, setSort] = useState<SortMode>("newest");
  const [clock] = useState(() => now ?? Date.now());
  // What this page view has sorted or decided, on top of what the server sent.
  const [aiNew, setAiNew] = useState<Record<string, AiPriority>>({});
  const [aiRun, setAiRun] = useState<AiSortRun | null>(null);
  const [criticalOnly, setCriticalOnly] = useState(false);
  const signals = useMemo<QueueSignals>(() => (aiSort ? { ...given, ai: { items: { ...given.ai?.items, ...aiNew }, lastRun: aiRun ?? given.ai?.lastRun ?? null } } : given), [given, aiSort, aiNew, aiRun]);
  const ai = signals.ai?.items;
  const hasAi = !!ai && cases.some((c) => ai[c.ref]);
  const rows = useMemo(() => {
    const found = filterCases(cases, f, NO_ASSIGN);
    const shown = criticalOnly ? found.filter((c) => isCritical(signals.ai?.items[c.ref], signals.suggested[c.ref]?.level, detectEmergency(`${c.title}\n${c.description}`) !== null)) : found;
    return sortRows(shown, sort, signals);
  }, [cases, f, sort, signals, criticalOnly]);
  const timers = useMemo(() => new Map((signals.state?.items ?? []).map((x) => [x.ref, x])), [signals]);
  const again = useMemo(() => new Set((signals.again?.items ?? []).map((x) => x.ref)), [signals]);
  const rung = useMemo(() => new Map((signals.nudge?.items ?? []).map((x) => [x.ref, x.rung])), [signals]);
  const showUnavailable = !given.state && !given.again && !given.nudge && Object.keys(given.suggested).length === 0 && given !== NO_SIGNALS;
  const allOn = rows.length > 0 && rows.every((r) => sel.includes(r.ref));
  const toggle = (ref: string) => setSel((s) => (s.includes(ref) ? s.filter((x) => x !== ref) : [...s, ref]));

  function exportCsv() {
    const csv = casesToCsv(rows, {}, t.odCsvHeader.split(","));
    const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "jonokotha-cases.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  // Bulk assign goes to yourself, one request per case (each is checked and audited by the server). A colleague needs a staff directory the API does not have yet.
  async function confirmAssign() {
    setBusy(true);
    try {
      const me = await fetchMyId();
      const results = await Promise.allSettled(sel.map((r) => assignTo(r, me)));
      const ok = results.filter((r) => r.status === "fulfilled").length;
      const denied = results.some((r) => r.status === "rejected" && r.reason instanceof ApiError && r.reason.status === 403);
      toast(ok === sel.length ? "success" : "error", ok === sel.length ? fillNum(t.odBulkDone, { n: ok }, lang) : denied ? t.ofToastForbidden : fillNum(t.odBulkPartial, { n: ok, total: sel.length }, lang));
      router.refresh();
    } catch {
      toast("error", t.ofToastFail);
    }
    setBusy(false); setSel([]); setDlg(false);
  }

  return (
    <section aria-labelledby="cases-h" className="space-y-3">
      <h2 id="cases-h" className="jk-h2">{t.queue}</h2>
      {aiSort && <AiSortBar cases={cases} constituency={aiSort.constituency} canSort={aiSort.canSort} ai={signals.ai ?? null} onSorted={(r) => { setAiNew((m) => ({ ...m, ...r.items })); if (r.lastRun) setAiRun(r.lastRun); if (r.sorted > 0) setSort("ai"); }} />}
      <form role="search" onSubmit={(e) => e.preventDefault()} className="jk-card grid gap-3 rounded-2xl p-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label={t.odSearch} type="search" hint={t.srBanglish} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <Select label={t.odStatus} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as CaseFilter["status"] })} options={[{ value: "all", label: t.odAll }, ...STATUSES.map((s) => ({ value: s, label: t.statuses[s] }))]} />
        <Select label={t.q15SortLabel} value={sort} onChange={(e) => setSort(e.target.value as SortMode)} options={[...SORT_MODES.map((m) => ({ value: m, label: t[`q15Sort_${m as "newest" | "serious" | "due"}` as const] })), ...(hasAi ? [{ value: "ai", label: t.aisSortMode }] : [])]} hint={sort === "ai" ? t.aisSortNote : t.q15SortNote} />
        <Select label={t.odCategory} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as CaseFilter["category"] })} options={[{ value: "all", label: t.odAll }, ...CATEGORIES.map((c) => ({ value: c, label: t.cats[c] }))]} />
        {hasAi && <Select label={t.aisFilter} value={criticalOnly ? "critical" : "all"} onChange={(e) => setCriticalOnly(e.target.value === "critical")} options={[{ value: "all", label: t.odAll }, { value: "critical", label: t.aisFilterCritical }]} />}
      </form>

      <details className="rounded-2xl px-3">
        <summary className="min-h-11 cursor-pointer py-2.5 font-medium">{t.odSavedFilters}</summary>
        <div className="space-y-2 pb-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-48"><Input label={t.odFilterName} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></div>
            <Button variant="secondary" disabled={!name.trim()} onClick={() => { setSaved([...saved.filter((s) => s.name !== name.trim()), { name: name.trim(), f }]); setName(""); }}>{t.odSaveFilter}</Button>
          </div>
          {saved.length > 0 && (
            <>
              <ul className="flex flex-wrap gap-2">
                {saved.map((s) => (
                  <li key={s.name} className="inline-flex items-center gap-1 rounded-full border border-line bg-white ps-1">
                    <Button variant="ghost" onClick={() => setF(s.f)} aria-label={`${t.odApply}: ${s.name}`}>{s.name}</Button>
                    <Button variant="ghost" onClick={() => setSaved(saved.filter((x) => x.name !== s.name))} aria-label={`${t.odDeleteSaved}: ${s.name}`}>✕</Button>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted">{t.odSavedLocal}</p>
            </>
          )}
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-3" aria-live="polite">
        <span className="text-sm text-muted">{fillNum(t.odCountShown, { n: rows.length }, lang)}</span>
        {sel.length > 0 && <Badge tone="info">{fillNum(t.odSelected, { n: sel.length }, lang)}</Badge>}
        <Button variant="secondary" disabled={sel.length === 0} onClick={() => setDlg(true)}>{t.odBulkAssign}</Button>
        <Button variant="secondary" disabled={rows.length === 0} onClick={exportCsv}>{t.odExport}</Button>
      </div>
      <p className="text-xs text-muted">{t.odExportNote}</p>
      {showUnavailable && <p role="status" className="text-sm text-muted">{t.q15Unavailable}</p>}

      {rows.length === 0 ? <p className="rounded-xl border border-line/40 bg-white p-4">{t.odNoRows}</p> : (
        // On phones each row becomes a card (.jk-rows in globals.css). The roles are written out so screen readers still hear a table then.
        <div className="jk-rows-wrap jk-card overflow-x-auto">
          <table role="table" className="jk-rows w-full text-left text-sm">
            <caption className="sr-only">{t.ofQueueAria}</caption>
            <thead role="rowgroup" className="jk-sand sticky top-0">
              <tr role="row">
                <th role="columnheader" scope="col" className="px-2 py-2"><label className="flex min-h-11 min-w-11 items-center justify-center gap-2"><input type="checkbox" className="size-5 accent-civic" checked={allOn} onChange={() => setSel(allOn ? [] : rows.map((r) => r.ref))} /><span className="sr-only max-md:not-sr-only">{t.odSelectAll}</span></label></th>
                {[t.ofColTitle, t.ofColCat, t.ofColArea, t.ofColStatus, t.q15ColPriority, t.q15ColTimer, t.q15ColFlags, t.ofColDate].map((h) => <th role="columnheader" key={h} scope="col" className="px-2 py-3 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-slate-100">
              {rows.map((c) => (
                <tr role="row" key={c.ref} className={ai?.[c.ref] ? undefined : "hover:bg-slate-50"}>
                  <td role="cell" className="px-2 py-1"><label className="flex min-h-11 min-w-11 items-center justify-center"><input type="checkbox" className="size-5 accent-civic" checked={sel.includes(c.ref)} onChange={() => toggle(c.ref)} /><span className="sr-only">{fillNum(t.odSelectRow, { ref: c.ref }, lang)}</span></label></td>
                  {/* A long unbroken title (a pasted web address) is cut after two lines instead of widening the table. The number sits under it, which saves a column. */}
                  <td role="cell" className="jk-rows-title min-w-44 max-w-xs px-2 py-1 font-medium">
                    <Link href={`/office/${c.ref}`} className={`flex min-h-11 items-center text-civic underline ${focus}`}><span className="line-clamp-2 [overflow-wrap:anywhere]">{c.title}</span></Link>
                    <span className="block whitespace-nowrap text-xs font-normal text-muted"><span className="sr-only">{t.ofColRef}: </span>{c.ref}</span>
                  </td>
                  <td role="cell" className="min-w-20 px-2 py-1 text-teal-strong">{t.cats[c.category]}</td>
                  <td role="cell" className="max-w-40 px-2 py-1"><span className="line-clamp-2 min-w-24 [overflow-wrap:anywhere]">{c.area || t.ofNoArea}</span></td>
                  {/* Fixed minimum widths keep the chips and the reply goal on one or two lines; the table scrolls sideways before it squeezes them. */}
                  <td role="cell" className="min-w-36 px-2 py-1"><StatusChip status={c.status} label={t.statuses[c.status]} /></td>
                  <td role="cell" data-label={t.q15ColPriority} className={ai?.[c.ref] ? "min-w-26 max-w-44 px-2 py-1" : "min-w-20 px-2 py-1"}>
                    {aiSort && ai?.[c.ref]
                      ? <AiPriorityCell record={c} ai={ai[c.ref]} rules={signals.suggested[c.ref]} constituency={aiSort.constituency} canDecide={aiSort.canDecide} canSort={aiSort.canSort} onChange={(next) => setAiNew((m) => ({ ...m, [c.ref]: next }))} />
                      : <PriorityCell s={signals.suggested[c.ref]} />}
                  </td>
                  <td role="cell" data-label={t.q15ColTimer} className="min-w-28 px-2 py-1"><TimerCell timer={timers.get(c.ref)} now={clock} /></td>
                  <td role="cell" className="min-w-28 px-2 py-1"><span className="jk-flag-cell inline-flex flex-wrap gap-1">
                    {again.has(c.ref) && <Badge tone="warning">{t.ooAgainBadge}</Badge>}
                    {rung.has(c.ref) && <Badge tone={rung.get(c.ref) === 3 ? "danger" : "warning"}>{rung.get(c.ref) === 1 ? t.ooRung1 : rung.get(c.ref) === 2 ? t.ooRung2 : t.ooRung3}</Badge>}
                  </span></td>
                  <td role="cell" className="min-w-28 px-2 py-1 text-muted">{fmtDate(c.createdAt, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={dlg} onClose={() => !busy && setDlg(false)} busy={busy} title={fillNum(t.odBulkTitle, { n: sel.length }, lang)} description={t.odBulkBody}
        actions={<><Button variant="ghost" disabled={busy} onClick={() => setDlg(false)}>{t.cpCancel}</Button><Button loading={busy} onClick={() => void confirmAssign()}>{t.odBulkConfirm}</Button></>} />
    </section>
  );
}
