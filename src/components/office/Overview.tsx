import type { ReactNode } from "react";
import Link from "next/link";
import Card from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/Button";
import { IdeasIcon, IssuesIcon, ProgressIcon, ResolvedIcon, AlertIcon } from "@/components/ui/TileIcons";
import { fmtNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { fillNum } from "@/lib/format";
import type { Overview as O } from "@/lib/office";
import { NO_SIGNALS, queueTiles, type QueueSignals, type Tile } from "@/lib/office-queue";

/**
 * Dashboard tiles. Real counts from the database; a tile whose data could not be read, or does not exist, says so plainly instead of inventing a number.
 * Reply-time goals are the office's own targets: the note says they are not promises to citizens.
 */
export default function Overview({ o, t, lang, signals = NO_SIGNALS }: { o: O; t: Dict; lang: Lang; signals?: QueueSignals }) {
  const real: [string, number, ReactNode][] = [[t.odNew, o.newReports, <AlertIcon key="a" className="size-9" />], [t.odWaiting, o.waiting, <ProgressIcon key="b" className="size-9" />], [t.odForwarded, o.forwarded, <IdeasIcon key="c" className="size-9" />], [t.odResolvedMonth, o.resolvedThisMonth, <ResolvedIcon key="d" className="size-9" />], [t.odTotal, o.total, <IssuesIcon key="e" className="size-9" />]];
  const tiles = queueTiles(signals);
  const extra: [string, string, Tile][] = [
    [t.odUnassigned, t.q15TileUnassigned, tiles.unassigned], [t.odHighPriority, t.q15TileHigh, tiles.highPriority],
    [t.odOverdue, t.q15TileOverdue, tiles.overdue], [t.odSatisfaction, "", tiles.satisfaction],
  ];
  const noneText = (w: Extract<Tile, { kind: "none" }>["why"]) => (w === "no_targets" ? t.q15TileNoTargets : w === "too_few_ratings" ? t.q15TileSatFew : t.q15TileUnavailable);
  const withoutTarget = signals.state?.totals.without_target ?? 0;
  return (
    <section aria-labelledby="od-h" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="od-h" className="jk-h2">{t.odOverview}</h2>
        <div className="flex flex-wrap gap-2">
          <Link href="/office/kpis" className={buttonClass({ variant: "secondary" })}>{t.mxOfficeLink}</Link>
          <Link href="/office/announcements" className={buttonClass({ variant: "secondary" })}>{t.odAnnouncements}</Link>
        </div>
      </div>
      <p className="text-sm text-muted">{t.odOverviewNote}</p>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {real.map(([k, v, icon]) => (
          <Card key={k} padded={false} className="p-3">
            <dt className="flex items-center gap-2 text-sm text-muted">{icon}{k}</dt>
            <dd className="text-3xl font-semibold text-civic">{fmtNum(v, lang)}</dd>
          </Card>
        ))}
        {extra.map(([k, note, tile]) => (
          <Card key={k} padded={false} className={tile.kind === "none" ? "border-dashed p-3" : "p-3"}>
            <dt className="text-sm text-muted">{k}</dt>
            {tile.kind === "count" && <dd className="text-3xl font-semibold text-civic">{fmtNum(tile.value, lang)}<span className="block text-xs font-normal text-muted">{note}</span></dd>}
            {tile.kind === "rating" && <dd className="text-3xl font-semibold text-civic">{fmtNum(Math.round(tile.average * 10) / 10, lang)}<span className="block text-xs font-normal text-muted">{fillNum(t.q15TileSat, { avg: fmtNum(Math.round(tile.average * 10) / 10, lang), n: tile.n }, lang)}</span></dd>}
            {tile.kind === "none" && <dd className="text-3xl font-semibold text-muted" aria-label={noneText(tile.why)}>—<span className="block text-xs font-normal">{noneText(tile.why)}</span></dd>}
          </Card>
        ))}
      </dl>
      <p className="text-xs text-muted">{t.q15TargetsNote}</p>
      {withoutTarget > 0 && <p className="text-xs text-muted">{fillNum(t.q15NoTargetCount, { n: withoutTarget }, lang)}</p>}
    </section>
  );
}
