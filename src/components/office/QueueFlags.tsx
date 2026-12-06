"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import QueryProvider from "@/components/QueryProvider";
import Boundary from "@/components/office/ws/Boundary";
import Badge from "@/components/ui/Badge";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDate } from "@/lib/format";
import { nudgeCounts, type AgainData, type NudgeData } from "@/lib/office-ops";
import { fetchQueueFlags } from "@/lib/office-ops-api";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";

/** Two read-only hints for the queue: "reported again after repair" and the nudge ladder. Nothing is sent and no status changes from here. */
export default function QueueFlags({ constituency }: { constituency: string }) {
  return <QueryProvider><Inner constituency={constituency} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const q = useQuery({ queryKey: ["office-queue-flags", constituency], queryFn: () => fetchQueueFlags(constituency) });
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Boundary q={q} emptyTitle={t.ooFlagsError}>{(d) => <><Again d={d.again} /><Nudge d={d.nudge} /></>}</Boundary>
    </div>
  );
}

function Again({ d }: { d: AgainData }) {
  const t = useT();
  const lang = useLang();
  return (
    <section aria-labelledby="oo-again-h" className="space-y-2 jk-card p-4">
      <h2 id="oo-again-h" className="jk-h2">{t.ooAgainTitle}</h2>
      <p className="text-sm text-muted">{t.ooAgainLead}</p>
      {d.items.length === 0 ? <p className="text-sm">{t.ooAgainNone}</p> : (
        <ul className="space-y-2">
          {d.items.map((i) => (
            <li key={i.ref} className="text-sm">
              <Badge tone="warning">{t.ooAgainBadge}</Badge>{" "}
              <Link href={`/office/${i.ref}`} className={`inline-flex min-h-11 items-center text-civic underline ${focus}`}>{i.ref}</Link>
              <p>{fillNum(t.ooAgainRow, { ref: i.ref, earlier: i.earlier_ref, date: fmtDate(i.earlier_resolved_at, lang) }, lang)}</p>
              <p className="text-xs text-muted">{i.basis === "position" && i.distance_m != null ? fillNum(t.ooAgainClose, { m: i.distance_m }, lang) : t.ooAgainName}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Nudge({ d }: { d: NudgeData }) {
  const t = useT();
  const lang = useLang();
  const counts = nudgeCounts(d);
  const rungs = [3, 2, 1] as const;
  const name = { 1: t.ooRung1, 2: t.ooRung2, 3: t.ooRung3 } as const;
  const hint = { 1: t.ooRungHint1, 2: t.ooRungHint2, 3: t.ooRungHint3 } as const;
  return (
    <section aria-labelledby="oo-nudge-h" className="space-y-2 jk-card p-4">
      <h2 id="oo-nudge-h" className="jk-h2">{t.ooNudgeTitle}</h2>
      <p className="text-sm text-muted">{t.ooNudgeLead}</p>
      {d.items.length === 0 ? <p className="text-sm">{t.ooNudgeNone}</p> : rungs.filter((r) => counts[r] > 0).map((r) => (
        <div key={r}>
          <h3 className="text-sm font-medium">{name[r]} <span className="font-normal text-muted">({hint[r]}): {fillNum("{n}", { n: counts[r] }, lang)}</span></h3>
          <ul>
            {d.items.filter((i) => i.rung === r).map((i) => (
              <li key={i.ref} className="text-sm">
                <Link href={`/office/${i.ref}`} className={`inline-flex min-h-11 items-center text-civic underline ${focus}`}>{i.ref}</Link>{" "}
                {fillNum(t.ooNudgeRow, { kind: t[`ooNudgeKind_${i.due_kind}` as const], h: i.hours_late }, lang)}
                {!i.assigned && <> <Badge tone="neutral">{t.ooNudgeUnassigned}</Badge></>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {d.without_target > 0 && <p className="text-xs text-muted">{fillNum(t.ooNudgeNoTarget, { n: d.without_target }, lang)}</p>}
    </section>
  );
}
