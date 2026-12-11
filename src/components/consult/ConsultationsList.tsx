"use client";
import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import type { HelpIconName } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import { buttonClass } from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Chip from "@/components/ui/Chip";
import { cx } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import PlannedPanel from "@/components/ui/PlannedPanel";
import Segmented from "@/components/ui/Segmented";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fetchConsultations, type ConsultationItem, type ConsultStatus } from "@/lib/consult-api";
import { fillNum, fmtDay } from "@/lib/format";
import { withDigits } from "@/lib/numerals";

const STATUSES: ConsultStatus[] = ["open", "closed", "reported"];
export const CONSULT_LOOK: Record<ConsultStatus, { tint: string; icon: HelpIconName }> = {
  open: { tint: "jk-chip-done", icon: "clock" },
  closed: { tint: "jk-chip-off", icon: "lock" },
  reported: { tint: "jk-chip-progress", icon: "check" },
};

/** Public list of consultations in the chosen area (F7.1). Open and closed ones as cards; published results full width under them. */
export default function ConsultationsList(props: { constituency: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const [filter, setFilter] = useState("all");
  const qs = useQueries({ queries: STATUSES.map((s) => ({ queryKey: ["consultations", constituency, s], queryFn: () => fetchConsultations(constituency, s) })) });
  const label: Record<ConsultStatus, string> = { open: t.csTabOpen, closed: t.csTabClosed, reported: t.csTabReported };
  const planned = qs.some((q) => q.data?.kind === "planned");
  // One row per reference, even if a server ignores the status in the request.
  const all = [...new Map(qs.flatMap((q) => (q.data?.kind === "ok" ? q.data.data : [])).map((c) => [c.ref, c])).values()];
  const present = STATUSES.filter((s) => all.some((c) => c.status === s));
  const shown = filter === "all" ? all : all.filter((c) => c.status === filter);
  const running = shown.filter((c) => c.status !== "reported");
  const reported = shown.filter((c) => c.status === "reported");
  const count = (name: string, n: number) => `${name} (${withDigits(String(n), lang)})`;
  return (
    <div className="space-y-4">
      <AsyncBlock pending={qs.some((q) => q.isPending)} error={qs.find((q) => q.error)?.error ?? null} onRetry={() => qs.forEach((q) => void q.refetch())}>
        {planned ? <PlannedPanel title={t.csPlannedTitle} body={t.csPlannedBody} /> : all.length === 0 ? <EmptyState title={t.csEmpty} body={t.csEmptyBody} /> : (
          <>
            {present.length > 1 && (
              <Segmented fit legendHidden legend={t.b4Filter} value={filter} onChange={setFilter}
                options={[{ value: "all", label: count(t.b4All, all.length) }, ...present.map((s) => ({ value: s, label: count(label[s], all.filter((c) => c.status === s).length) }))]} />
            )}
            {running.length > 0 && <ul className="grid gap-4 sm:grid-cols-2">{running.map((c) => <li key={c.ref}><Item c={c} label={label[c.status]} /></li>)}</ul>}
            {reported.length > 0 && <ul className="space-y-4">{reported.map((c) => <li key={c.ref}><Item c={c} label={label[c.status]} wide /></li>)}</ul>}
          </>
        )}
      </AsyncBlock>
    </div>
  );
}

function Item({ c, label, wide = false }: { c: ConsultationItem; label: string; wide?: boolean }) {
  const t = useT();
  const lang = useLang();
  const look = CONSULT_LOOK[c.status];
  const href = `/consultations/${encodeURIComponent(c.ref)}${c.status === "reported" ? "/report" : ""}`;
  return (
    <article className={cx("jk-card flex h-full flex-col gap-3 rounded-2xl p-4", wide && "sm:flex-row sm:items-center sm:justify-between")}>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tint={look.tint} icon={look.icon}>{label}</Chip>
          {c.is_sample && <CapabilityLabel status="sample" />}
          {c.closes_at && <span className="text-sm text-muted">{fillNum(c.status === "open" ? t.r1Closes : t.r1Closed, { date: fmtDay(c.closes_at, lang) }, lang)}</span>}
        </div>
        <h2 className="jk-h3 break-words">{c.question}</h2>
        {c.description && <p className="line-clamp-3 break-words text-sm text-muted">{c.description}</p>}
        <p className="text-sm text-muted">
          {c.statement_count !== null && fillNum(t.csStatements, { n: c.statement_count }, lang)}
          {" · "}
          {c.participant_count === null ? t.csPeopleFew : fillNum(t.csPeople, { n: c.participant_count }, lang)}
        </p>
      </div>
      <Link href={href} className={cx(buttonClass({ variant: c.status === "open" ? "primary" : "secondary" }), "shrink-0 !rounded-full", wide ? "w-full sm:w-auto" : "mt-auto w-full")}>
        {c.status === "reported" ? t.csSeeReport : t.csOpen}
      </Link>
    </article>
  );
}
