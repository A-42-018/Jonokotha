import type { ReactNode } from "react";
import ColumnChart from "@/components/charts/ColumnChart";
import Card from "@/components/ui/Card";
import { fillNum, fmtDay, fmtNum } from "@/lib/format";
import type { DivisionStats, GovStats } from "@/lib/gov-board";
import type { Dict, Lang } from "@/lib/i18n";
import { KIND_LABELS, type NoticeKind } from "@/lib/notice-rules";

type P = { t: Dict; lang: Lang };

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{head.map((h) => <th key={h} scope="col" className="border-b border-line py-1 pe-3 text-start font-semibold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border-b border-line/50 py-1 pe-3">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

const monthName = (m: string, lang: Lang) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** The figures of one body. A hidden cell is written in words, never as zero. No total is worked out here, so a hidden cell cannot be calculated back. */
export default function StatsPanel({ stats, divisions, t, lang }: P & { stats: GovStats; divisions: DivisionStats | null }) {
  const cell = (n: number | null) => (n === null ? t.gvpFew : fmtNum(n, lang));
  const num = (n: number) => fmtNum(n, lang);
  const r = stats.reports;
  const hidden = (r?.hidden_cells ?? 0) + stats.referrals.hidden_cells + (divisions?.hidden_cells ?? 0);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{fillNum(t.gvpAsOf, { date: fmtDay(stats.as_of, lang), n: stats.months }, lang)} {t.gvpApprox}</p>
      <p className="text-sm text-muted">{fillNum(t.gvpHidden, { n: hidden }, lang)}</p>
      <Card title={t.gvpReportsHead}>
        {!r ? <p className="text-muted">{t.gvpNoReports}</p> : (
          <>
            <Table caption={t.gvpReportsHead} head={[t.gvpMonth, t.gvpReported, t.gvpResolved]} rows={r.months.map((m) => [monthName(m.month, lang), cell(m.reported), cell(m.resolved)])} />
            <p className="mt-2 text-sm">{r.median_days_to_resolve === null ? t.gvpMedianNone : fillNum(t.gvpMedianResolve, { n: String(num(r.median_days_to_resolve)) }, lang)}</p>
          </>
        )}
      </Card>
      <Card title={t.gvpReferralsHead}>
        <Table caption={t.gvpReferralsHead} head={[t.gvpStage, t.gvpCount]} rows={stats.referrals.stages.map((s) => [(t[`gvpStage_${s.stage}` as keyof Dict] as string | undefined) ?? s.stage, cell(s.count)])} />
        <p className="mt-2 text-sm">{stats.referrals.median_days_to_acknowledge === null ? t.gvpMedianNone : fillNum(t.gvpMedianAck, { n: String(num(stats.referrals.median_days_to_acknowledge)) }, lang)}</p>
      </Card>
      <Card title={t.gvpNoticesHead}>
        {stats.notices.length === 0 ? <p className="text-muted">{t.gvpNoticesNone}</p>
          : <ColumnChart lang={lang} rows={stats.notices.map((n) => ({ key: n.kind, label: KIND_LABELS[n.kind as NoticeKind]?.[lang] ?? n.kind, value: n.count }))} />}
      </Card>
      <Card title={t.gvpProjectsHead}>
        {stats.projects.by_status.length === 0 ? <p className="text-muted">{t.gvpProjectsNone}</p> : (
          <>
            <ColumnChart lang={lang} rows={stats.projects.by_status.map((p) => ({ key: p.status, label: (t[`pjSt_${p.status}` as keyof Dict] as string | undefined) ?? p.status, value: p.count }))} />
            <p className="mt-2 text-sm">{fillNum(t.gvpDelayed, { n: stats.projects.delayed_milestones }, lang)}</p>
          </>
        )}
      </Card>
      {divisions && divisions.divisions.length > 0 && (
        <Card title={t.gvpDivisionsHead}>
          <Table caption={t.gvpDivisionsHead} head={[t.gvpDivision, t.gvpReported]} rows={divisions.divisions.map((d) => [d.division, num(d.reported)])} />
        </Card>
      )}
    </div>
  );
}
