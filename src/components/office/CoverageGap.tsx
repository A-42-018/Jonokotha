"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Boundary from "@/components/office/ws/Boundary";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { gapTotals, safeGap, type CoverageGap as Gap, type GapCell } from "@/lib/office-ops";
import { fetchCoverageGap } from "@/lib/office-ops-api";

const PERIODS = [30, 90, 180] as const;
// Three states told apart by fill AND by a mark inside the square, never by colour alone.
const FILL = { none: "bg-white", few: "bg-amber/30", ok: "bg-civic/25" } as const;
const MARK = { none: "∅", few: "<5", ok: "" } as const;

/** Where few or no reports come in. Counts under 5 never reach the screen (the database withholds them and `safeGap` drops any that slip through). */
export default function CoverageGap({ constituency }: { constituency: string }) {
  return <QueryProvider><Inner constituency={constituency} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const [days, setDays] = useState<number>(90);
  const q = useQuery({ queryKey: ["office-coverage-gap", constituency, days], queryFn: () => fetchCoverageGap(constituency, days) });
  const stateText = (c: GapCell) => (c.level === "none" ? t.ooGapNone : c.level === "few" ? t.ooGapFew : fillNum(t.ooGapOk, { n: c.count ?? 0 }, lang));
  return (
    <section aria-labelledby="oo-gap-h" className="space-y-3 jk-card p-4">
      <h2 id="oo-gap-h" className="jk-h2">{t.ooGapTitle}</h2>
      <p className="text-sm">{fillNum(t.ooGapLead, { days }, lang)}</p>
      <p className="rounded-lg border border-amber/60 bg-amber/10 p-2 text-sm text-amber-900">{t.ooGapWarn}</p>
      <label className="flex items-center gap-2 text-sm">
        <span>{t.ooGapDays}</span>
        <select className="min-h-11 rounded-lg border border-line bg-white px-2" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {PERIODS.map((p) => <option key={p} value={p}>{p === 30 ? t.ooGapDays30 : p === 90 ? t.ooGapDays90 : t.ooGapDays180}</option>)}
        </select>
      </label>
      <Boundary<Gap> q={q} isEmpty={(g) => g.cells.length === 0} emptyTitle={t.ooGapEmpty}>
        {(raw) => {
          const g = safeGap(raw);
          const n = gapTotals(g);
          return (
            <div className="space-y-2">
              <p className="text-sm" aria-live="polite">{fillNum(t.ooGapCounts, { none: n.none, few: n.few, ok: n.ok }, lang)}</p>
              <div className="grid max-w-xl gap-px rounded-lg border border-line bg-line/40 p-px" style={{ gridTemplateColumns: `repeat(${g.cols}, minmax(0, 1fr))` }} role="img" aria-label={t.ooGapTitle}>
                {/* The grid is a picture; the same facts are in the count line above and in the list of squares below for screen readers. */}
                {[...g.cells].sort((a, b) => b.row - a.row || a.col - b.col).map((c) => (
                  <div key={`${c.row}:${c.col}`} className={`flex aspect-square items-center justify-center text-[11px] text-slate-700 ${FILL[c.level]}`}>{c.level === "ok" ? c.count : MARK[c.level]}</div>
                ))}
              </div>
              <ul className="flex flex-wrap gap-3 text-xs text-muted" aria-label={t.ooGapKey}>
                <li className="inline-flex items-center gap-1"><span className="inline-block size-4 border border-line bg-white text-center text-[10px]" aria-hidden>∅</span>{t.ooGapNone}</li>
                <li className="inline-flex items-center gap-1"><span className="inline-block size-4 border border-line bg-amber/30 text-center text-[9px]" aria-hidden>&lt;5</span>{t.ooGapFew}</li>
                <li className="inline-flex items-center gap-1"><span className="inline-block size-4 border border-line bg-civic/25" aria-hidden />5+</li>
              </ul>
              <p className="text-xs text-muted">{t.ooGapSmall}</p>
              {g.reports_without_position > 0 && <p className="text-xs text-muted">{fillNum(t.ooGapNoPos, { n: g.reports_without_position, days }, lang)}</p>}
              <details className="text-sm">
                <summary className="min-h-11 cursor-pointer">{t.ooGapKey}</summary>
                <ul className="max-h-48 overflow-y-auto">{g.cells.filter((c) => c.level !== "ok" || c.count != null).map((c) => <li key={`${c.row}:${c.col}`}>{fillNum(t.ooGapCellAria, { row: c.row + 1, col: c.col + 1, state: stateText(c) }, lang)}</li>)}</ul>
              </details>
            </div>
          );
        }}
      </Boundary>
    </section>
  );
}
