"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { HelpIcon } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge, { type BadgeTone } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import EmptyState from "@/components/ui/EmptyState";
import { cx } from "@/components/ui/cx";
import PlannedPanel from "@/components/ui/PlannedPanel";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fetchCommitments, isLate, summary, type CommitmentStatus } from "@/lib/commitments-api";
import { fillNum, fmtDay } from "@/lib/format";
import CommitmentStatusChip, { COMMITMENT_LOOK } from "./CommitmentStatusChip";

export const ST_TONE: Record<CommitmentStatus, BadgeTone> = { planned: "neutral", in_progress: "info", delivered: "success", delayed: "warning", dropped: "danger" };
export const ST_ICON: Record<CommitmentStatus, string> = { planned: "○", in_progress: "◐", delivered: "✓", delayed: "⚠", dropped: "✕" };

// The order of the count tiles: what is finished first, what was dropped last.
const TILES: CommitmentStatus[] = ["delivered", "in_progress", "delayed", "planned", "dropped"];

/** Public commitment tracker for the chosen area (F7.7). Labelled "office commitment" everywhere; the office's own record, not checked by Jonokotha. */
export default function CommitmentsList(props: { constituency: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const [filter, setFilter] = useState<CommitmentStatus | "all">("all");
  const q = useQuery({ queryKey: ["commitments", constituency], queryFn: () => fetchCommitments(constituency), retry: false });
  const all = q.data?.kind === "ok" ? q.data.data : [];
  const counts = summary(all);
  const rows = filter === "all" ? all : all.filter((c) => c.status === filter);
  const latest = all.reduce((max, c) => (c.updated_at > max ? c.updated_at : max), "");
  const tiles = [
    { key: "all" as const, label: t.tkAll, n: all.length, tint: "jk-card" },
    ...TILES.map((s) => ({ key: s, label: t[`tkSt_${s}` as "tkSt_planned"], n: counts[s], tint: COMMITMENT_LOOK[s].tint })),
  ];
  return (
    <div className="space-y-4">
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {q.data?.kind === "planned" ? <PlannedPanel title={t.tkPlannedTitle} body={t.r1PlannedBody} /> : q.data && all.length === 0 ? <EmptyState title={t.tkEmpty} body={t.tkEmptyBody} /> : q.data && (
          <>
            {/* The counts are also the filter: press one to see only those. */}
            <div role="group" aria-label={t.tkSummary} className="grid grid-cols-3 gap-2 lg:grid-cols-6">
              {tiles.map((x) => (
                <button key={x.key} type="button" aria-pressed={filter === x.key} onClick={() => setFilter(x.key)}
                  className={cx("jk-chip flex min-h-16 flex-col items-start justify-center rounded-2xl border-[3px] px-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic", x.tint, filter === x.key ? "jk-seg-on !border-current" : "!border-transparent")}>
                  <span className="text-xl font-bold">{fillNum(t.tkCount, { n: x.n }, lang)}</span>
                  <span className="text-sm font-semibold leading-snug">{x.label}</span>
                </button>
              ))}
            </div>
            <p className="jk-amber-soft jk-solid flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm">
              <HelpIcon name="shield" className="mt-0.5 size-5" />
              <span>{t.tkNotChecked} {latest && fillNum(t.ctrLatest, { date: fmtDay(latest, lang) }, lang)}</span>
            </p>
            {rows.length === 0 && <p className="text-muted">{t.ctrNone}</p>}
            <ul className="grid gap-4 sm:grid-cols-2">
              {rows.map((c) => (
                <li key={c.ref}>
                  <article className="jk-card flex h-full flex-col gap-2 rounded-2xl p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CommitmentStatusChip status={c.status} />
                      <p className="text-sm text-muted">{fillNum(t.tkUpdated, { date: fmtDay(c.updated_at, lang) }, lang)}</p>
                    </div>
                    <h2 className="jk-h3 break-words">{c.title}</h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="teal">{t.tkLabel}</Badge>
                      {c.is_sample && <CapabilityLabel status="sample" />}
                      {isLate(c) && <Badge tone="warning" icon="!">{t.tkLate}</Badge>}
                    </div>
                    {c.due_date && <p className="text-sm text-muted">{fillNum(t.tkDue, { date: fmtDay(c.due_date, lang) }, lang)}</p>}
                    <Link href={`/commitments/${encodeURIComponent(c.ref)}`} className={cx(buttonClass({ variant: "secondary", full: true }), "mt-auto !rounded-full")}>
                      {t.tkSee}
                      <HelpIcon name="arrow" className="size-4" />
                    </Link>
                  </article>
                </li>
              ))}
            </ul>
          </>
        )}
      </AsyncBlock>
    </div>
  );
}
