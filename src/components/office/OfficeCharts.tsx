import BarList from "@/components/charts/BarList";
import Card from "@/components/ui/Card";
import type { Dict, Lang } from "@/lib/i18n";
import type { CaseRecord } from "@/lib/types";
import { areaCounts, categoryCounts, statusCounts } from "@/lib/office-charts";

/** Real counts from the cases the staff member can see: by category, by status and most reported areas, as flat bars. */
export default function OfficeCharts({ cases, t, lang }: { cases: CaseRecord[]; t: Dict; lang: Lang }) {
  const cats = categoryCounts(cases).map((c) => ({ key: c.key, label: t.cats[c.key as keyof typeof t.cats] ?? c.key, value: c.value }));
  const statuses = statusCounts(cases).map((s) => ({ key: s.key, label: t.statuses[s.key as keyof typeof t.statuses] ?? s.key, value: s.value }));
  const areas = areaCounts(cases, 5);
  const empty = <p className="text-sm text-muted">{t.rfChartEmpty}</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      <Card as="section" title={t.rfChartCategory} headingAs="h2" className="min-w-0">
        {cats.length ? <BarList rows={cats} lang={lang} /> : empty}
      </Card>
      <Card as="section" title={t.rfChartStatus} headingAs="h2" className="min-w-0">
        {statuses.length ? <BarList rows={statuses} lang={lang} /> : empty}
      </Card>
      <Card as="section" title={t.rfChartAreas} headingAs="h2" className="min-w-0">
        {areas.length ? <BarList rows={areas.map((a) => ({ key: a.key, label: a.key, value: a.value }))} lang={lang} /> : empty}
      </Card>
    </div>
  );
}
