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
 */
export default function CaseTable({ cases, signals = NO_SIGNALS, now }: { cases: CaseRecord[]; signals?: QueueSignals; now?: number }) {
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
  const rows = useMemo(() => sortRows(filterCases(cases, f, NO_ASSIGN), sort, signals), [cases, f, sort, signals]);
  const timers = useMemo(() => new Map((signals.state?.items ?? []).map((x) => [x.ref, x])), [signals]);
  const again = useMemo(() => new Set((signals.again?.items ?? []).map((x) => x.ref)), [signals]);
  const rung = useMemo(() => new Map((signals.nudge?.items ?? []).map((x) => [x.ref, x.rung])), [signals]);
  const showUnavailable = !signals.state && !signals.again && !signals.nudge && Object.keys(signals.suggested).length === 0 && signals !== NO_SIGNALS;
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
      <form role="search" onSubmit={(e) => e.preventDefault()} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Input label={t.odSearch} type="search" hint={t.srBanglish} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <Select label={t.odStatus} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as CaseFilter["status"] })} options={[{ value: "all", label: t.odAll }, ...STATUSES.map((s) => ({ value: s, label: t.statuses[s] }))]} />
        <Select label={t.q15SortLabel} value={sort} onChange={(e) => setSort(e.target.value as SortMode)} options={SORT_MODES.map((m) => ({ value: m, label: t[`q15Sort_${m}` as const] }))} hint={t.q15SortNote} />
        <Select label={t.odCategory} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as CaseFilter["category"] })} options={[{ value: "all", label: t.odAll }, ...CATEGORIES.map((c) => ({ value: c, label: t.cats[c] }))]} />
      </form>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48"><Input label={t.odFilterName} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></div>
        <Button variant="secondary" disabled={!name.trim()} onClick={() => { setSaved([...saved.filter((s) => s.name !== name.trim()), { name: name.trim(), f }]); setName(""); }}>{t.odSaveFilter}</Button>
      </div>
      {saved.length > 0 && (
        <div>
          <h3 className="text-sm font-medium">{t.odSavedFilters}</h3>
          <ul className="flex flex-wrap gap-2">
            {saved.map((s) => (
              <li key={s.name} className="inline-flex items-center gap-1 rounded-full border border-line bg-white ps-1">
                <Button variant="ghost" onClick={() => setF(s.f)} aria-label={`${t.odApply}: ${s.name}`}>{s.name}</Button>
                <Button variant="ghost" onClick={() => setSaved(saved.filter((x) => x.name !== s.name))} aria-label={`${t.odDeleteSaved}: ${s.name}`}>✕</Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">{t.odSavedLocal}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3" aria-live="polite">
        <span className="text-sm text-muted">{fillNum(t.odCountShown, { n: rows.length }, lang)}</span>
        {sel.length > 0 && <Badge tone="info">{fillNum(t.odSelected, { n: sel.length }, lang)}</Badge>}
        <Button variant="secondary" disabled={sel.length === 0} onClick={() => setDlg(true)}>{t.odBulkAssign}</Button>
        <Button variant="secondary" disabled={rows.length === 0} onClick={exportCsv}>{t.odExport}</Button>
      </div>
      <p className="text-xs text-muted">{t.odExportNote}</p>
      {showUnavailable && <p role="status" className="text-sm text-muted">{t.q15Unavailable}</p>}

      {rows.length === 0 ? <p className="rounded-xl border border-line/40 bg-white p-4">{t.odNoRows}</p> : (
        <div className="overflow-x-auto jk-card">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{t.ofQueueAria}</caption>
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="px-3 py-2"><label className="flex min-h-11 min-w-11 items-center justify-center gap-2"><input type="checkbox" className="size-5 accent-civic" checked={allOn} onChange={() => setSel(allOn ? [] : rows.map((r) => r.ref))} /><span className="sr-only">{t.odSelectAll}</span></label></th>
                {[t.ofColRef, t.ofColTitle, t.ofColCat, t.ofColArea, t.ofColStatus, t.q15ColPriority, t.q15ColTimer, t.q15ColFlags, t.ofColDate].map((h) => <th key={h} scope="col" className="px-3 py-3 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((c) => (
                <tr key={c.ref} className="hover:bg-slate-50">
                  <td className="px-3 py-1"><label className="flex min-h-11 min-w-11 items-center justify-center"><input type="checkbox" className="size-5 accent-civic" checked={sel.includes(c.ref)} onChange={() => toggle(c.ref)} /><span className="sr-only">{fillNum(t.odSelectRow, { ref: c.ref }, lang)}</span></label></td>
                  <td className="whitespace-nowrap px-3 py-1 text-slate-600">{c.ref}</td>
                  <td className="min-w-56 px-3 py-1 font-medium"><Link href={`/office/${c.ref}`} className={`inline-flex min-h-11 items-center text-civic underline ${focus}`}>{c.title}</Link></td>
                  <td className="whitespace-nowrap px-3 py-1 text-teal-strong">{t.cats[c.category]}</td>
                  <td className="px-3 py-1">{c.area || t.ofNoArea}</td>
                  <td className="px-3 py-1"><StatusChip status={c.status} label={t.statuses[c.status]} /></td>
                  <td className="px-3 py-1"><PriorityCell s={signals.suggested[c.ref]} /></td>
                  <td className="px-3 py-1"><TimerCell timer={timers.get(c.ref)} now={clock} /></td>
                  <td className="px-3 py-1"><span className="inline-flex flex-wrap gap-1">
                    {again.has(c.ref) && <Badge tone="warning">{t.ooAgainBadge}</Badge>}
                    {rung.has(c.ref) && <Badge tone={rung.get(c.ref) === 3 ? "danger" : "warning"}>{rung.get(c.ref) === 1 ? t.ooRung1 : rung.get(c.ref) === 2 ? t.ooRung2 : t.ooRung3}</Badge>}
                  </span></td>
                  <td className="whitespace-nowrap px-3 py-1 text-slate-600">{fmtDate(c.createdAt, lang)}</td>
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
