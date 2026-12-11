import CapabilityLabel from "@/components/ui/CapabilityLabel";
import EmptyState from "@/components/ui/EmptyState";
import { fmtNum } from "@/lib/format";
import { dict, type Lang } from "@/lib/i18n";
import type { Loaded } from "@/lib/home-data";
import type { Trend } from "@/lib/trends";
import TrendChartLazy from "./TrendChartLazy";

/** Month-by-month figures (WP D): a table everyone can read, with a chart of the same numbers above it. */
export default function Trends({ lang, trend }: { lang: Lang; trend: Loaded<Trend> }) {
  const t = dict[lang];
  const name = (month: string, year?: "numeric") => new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { month: "short", year, timeZone: "UTC" }).format(new Date(`${month}-15T00:00:00Z`));
  const shown = trend.ok && trend.data.rows.some((r) => r.reported !== null);
  // A hidden "reported" is always under five. A hidden "solved" may be large (the rest is small), so it only says "not shown".
  const cell = (n: number | null, hidden: string) => (n === null ? <span className="text-muted">{hidden}</span> : fmtNum(n, lang));
  return (
    <section aria-labelledby="tr-trend" className="space-y-3">
      <div className="space-y-1">
        <h2 id="tr-trend" className="jk-h2 flex flex-wrap items-center gap-2">{t.trnTitle}{trend.ok && trend.data.sample && <CapabilityLabel status="sample" />}</h2>
        <p className="text-sm text-muted">{t.trnLead}</p>
      </div>
      {!trend.ok ? <p role="alert">{t.trnFail}</p> : !shown ? <EmptyState title={t.trnEmpty} body={t.trnHidden} /> : (
        <div className="jk-card space-y-4 p-4">
          <TrendChartLazy description={t.trnChart} lang={lang} names={{ reported: t.trnReported, solved: t.trnSolved }}
            data={trend.data.rows.map((r) => ({ label: name(r.month), reported: r.reported, solved: r.solved }))} />
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-start">
                <th scope="col" className="py-2 text-start font-semibold">{t.trnMonth}</th>
                <th scope="col" className="py-2 text-end font-semibold">{t.trnReported}</th>
                <th scope="col" className="py-2 text-end font-semibold">{t.trnSolved}</th>
              </tr>
            </thead>
            <tbody>
              {trend.data.rows.map((r) => (
                <tr key={r.month} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 text-start font-normal">{name(r.month, "numeric")}</th>
                  <td className="py-2 text-end tabular-nums">{cell(r.reported, t.trnFew)}</td>
                  <td className="py-2 text-end tabular-nums">{cell(r.solved, t.trnNotShown)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-sm text-muted">{t.trnHidden}</p>
        </div>
      )}
    </section>
  );
}
