"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Table from "@/components/ui/Table";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { fillNum, fmtDate, fmtNum } from "@/lib/format";
import { fetchShadow, runShadow, type ShadowDifference } from "@/lib/triage-api";

const LEVELS = ["low", "normal", "high", "urgent"] as const;

export default function ShadowPanel() { return <QueryProvider><Inner /></QueryProvider>; }

/** Admin back-test: the triage suggestion run silently on closed cases, set against the priority the office set by hand. Read-only for cases. */
function Inner() {
  const t = useT();
  const lang = useLang();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-shadow"], queryFn: fetchShadow, retry: false });
  const run = useMutation({ mutationFn: () => runShadow(25), onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-shadow"] }) });
  const lv = (k: string) => t[`tgLevel_${k}` as keyof typeof t] as string;
  const s = q.data?.summary;
  const cell = (p: string, o: string) => s?.matrix.find((m) => m.predicted === p && m.office === o)?.n ?? 0;
  const stat = (label: string, n: number) => <div key={label} className="rounded-lg border border-line bg-white p-3"><dt className="text-xs text-muted">{label}</dt><dd className="text-xl font-semibold tabular-nums">{fmtNum(n, lang)}</dd></div>;

  if (q.isError) return <p role="alert" className="text-sm">{q.error instanceof ApiError && q.error.status === 403 ? t.tgsForbidden : t.tgsError}</p>;
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Badge tone="info" icon="🔍">{t.tgsBadge}</Badge>
        <p className="text-sm">{t.tgsBackTest}</p>
        <p className="text-sm text-muted">{t.tgsHonest}</p>
      </div>
      {!s ? <p className="text-sm text-muted">{t.tgLoading}</p> : (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {stat(t.tgsClosed, s.closed_total)}{stat(t.tgsChecked, s.checked)}{stat(t.tgsNotYet, s.not_yet_checked)}
            {stat(t.tgsWithheld, s.withheld)}{stat(t.tgsNoDecision, s.no_office_decision)}{stat(t.tgsCompared, s.compared)}
          </dl>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" loading={run.isPending} disabled={s.not_yet_checked === 0} onClick={() => run.mutate()}>{run.isPending ? t.tgsRunning : t.tgsRun}</Button>
            {run.isSuccess && <p role="status" className="text-sm">{run.data.checked ? fillNum(t.tgsRan, { n: run.data.checked }, lang) : t.tgsRanNone}</p>}
            {run.isError && <p role="alert" className="text-sm">{t.tgsError}</p>}
            {s.last_run_at && <p className="text-xs text-muted">{fillNum(t.tgsLastRun, { d: fmtDate(s.last_run_at, lang) }, lang)}</p>}
          </div>
          {s.checked === 0 ? <p className="text-sm text-muted">{t.tgsNoData}</p> : (
            <>
              {s.exact_pct === null || s.within_one_pct === null ? <p className="text-sm">{t.tgsTooFew}</p> : (
                <dl className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-line bg-white p-3"><dt className="text-xs text-muted">{t.tgsExact}</dt><dd className="text-xl font-semibold tabular-nums">{fmtNum(s.exact_pct, lang)}%</dd></div>
                  <div className="rounded-lg border border-line bg-white p-3"><dt className="text-xs text-muted">{t.tgsNear}</dt><dd className="text-xl font-semibold tabular-nums">{fmtNum(s.within_one_pct, lang)}%</dd></div>
                </dl>
              )}
              <section aria-labelledby="sh-m" className="space-y-2">
                <h2 id="sh-m" className="font-medium">{t.tgsMatrix}</h2>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[20rem] border-collapse text-sm">
                    <caption className="sr-only">{t.tgsMatrix}</caption>
                    <thead><tr><th scope="col" className="p-2 text-start text-xs text-muted">{t.tgsPredicted} \ {t.tgsOffice}</th>{LEVELS.map((o) => <th key={o} scope="col" className="p-2 text-end">{lv(o)}</th>)}</tr></thead>
                    <tbody>{LEVELS.map((p) => <tr key={p} className="border-t border-line"><th scope="row" className="p-2 text-start font-medium">{lv(p)}</th>{LEVELS.map((o) => <td key={o} className={`p-2 text-end tabular-nums ${p === o ? "font-semibold" : ""}`}>{fmtNum(cell(p, o), lang)}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              </section>
              <section aria-labelledby="sh-d" className="space-y-2">
                <h2 id="sh-d" className="font-medium">{t.tgsDiffTitle}</h2>
                <Table<ShadowDifference>
                  caption={t.tgsDiffTitle}
                  rows={q.data!.differences}
                  rowKey={(r) => r.ref}
                  empty={<p className="text-sm text-muted">{t.tgsDiffNone}</p>}
                  columns={[
                    { key: "ref", header: t.tgsRef, primary: true, nowrap: true, cell: (r) => r.ref },
                    { key: "p", header: t.tgsPredicted, cell: (r) => lv(r.predicted) },
                    { key: "o", header: t.tgsOffice, cell: (r) => lv(r.office) },
                    { key: "sc", header: t.tgSerious, align: "end", cell: (r) => fmtNum(r.score, lang) },
                    { key: "su", header: t.tgSure, align: "end", cell: (r) => fmtNum(r.sure, lang) },
                  ]}
                />
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
