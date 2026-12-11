"use client";
import { useQuery } from "@tanstack/react-query";
import { HelpIcon } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import { cx } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDay } from "@/lib/format";
import { answeredPercent, fetchResponsiveness, medianLabel } from "@/lib/mp-api";

/** The office's response figures for one area, always with their period. The same numbers as the MP page; never a ranking. */
export default function AreaFigures(props: { constituency: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["responsiveness", constituency], queryFn: () => fetchResponsiveness(constituency), retry: false });
  const s = q.data;
  const ok = !!s && typeof s.received === "number";
  const median = ok ? medianLabel(s.median_hours_to_first_response) : null;
  const n = (value: number) => fillNum(t.b4TrNumber, { n: value }, lang);
  return (
    <section aria-labelledby="tr-figures" className="space-y-3">
      <h2 id="tr-figures" className="jk-h2">{t.b4TrFigures}</h2>
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()} errorText={t.mrStatsFail}>
        {ok && (
          <>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
              {fillNum(t.mpResponsePeriod, { from: fmtDay(s.from, lang), to: fmtDay(s.to, lang) }, lang)}
              {s.is_sample && <CapabilityLabel status="sample" />}
            </p>
            {s.received === 0 ? <EmptyState title={t.b4TrEmpty} /> : (
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Tile tint="jk-chip-done" label={t.b4TrReceived} value={n(s.received)} />
              <Tile tint="jk-chip-progress" label={t.b4TrAnswered} value={n(s.answered)} note={fillNum(t.b4TrShare, { pc: answeredPercent(s) }, lang)} />
              <Tile tint="jk-chip-new" label={t.b4TrPending} value={n(s.pending)} />
              <Tile tint="jk-chip-off" label={t.b4TrMedian} value={median ? fillNum(median.unit === "days" ? t.mpDays : t.mpHoursN, { n: median.n }, lang) : t.b4TrNoTime} />
            </ul>
            )}
          </>
        )}
      </AsyncBlock>
      <p className="jk-mint flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm">
        <HelpIcon name="shield" className="mt-0.5 size-5" />
        <span><strong>{t.b4HowRead}</strong> {t.b4TrScope}</span>
      </p>
    </section>
  );
}

function Tile({ tint, label, value, note }: { tint: string; label: string; value: string; note?: string }) {
  return (
    <li className={cx("jk-chip rounded-2xl p-4", tint)}>
      <p className="text-sm font-semibold leading-snug">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
      {note && <p className="text-sm">{note}</p>}
    </li>
  );
}
