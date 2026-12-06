"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge from "@/components/ui/Badge";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { DECISION_KINDS, entryKey, fetchDecisions, type DecisionKind } from "@/lib/decision-log-api";
import { fillNum, fmtDay } from "@/lib/format";

/** Public decision log of one area: the office's own recorded decisions and reasons, from tables that already exist (WP 3). */
export default function DecisionLog(props: { constituency: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const [kind, setKind] = useState<DecisionKind | "all">("all");
  const q = useQuery({ queryKey: ["decisions", constituency, kind], queryFn: () => fetchDecisions(constituency, kind === "all" ? undefined : kind), retry: 1 });
  const chip = (on: boolean) => `min-h-11 rounded-full border px-4 ${on ? "border-civic bg-civic text-white" : "border-civic bg-white text-civic"}`;
  return (
    <div className="space-y-3">
      <div role="group" aria-label={t.dlFilter} className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={kind === "all"} onClick={() => setKind("all")} className={chip(kind === "all")}>{t.dlAll}</button>
        {DECISION_KINDS.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={chip(kind === k)}>{t[`dlKind_${k}` as "dlKind_idea"]}</button>)}
      </div>
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {q.data && (q.data.length === 0 ? <EmptyState title={t.dlEmpty} body={t.dlEmptyBody} /> : (
          <>
            <p className="text-sm text-muted">{fillNum(t.dlShown, { n: q.data.length }, lang)}</p>
            <ol className="space-y-3">
              {q.data.map((e) => (
                <li key={`${e.kind}-${e.ref}-${e.at}`}>
                  <Card as="article" title={e.title} headingAs="h2">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge tone="teal">{t[`dlKind_${e.kind}` as "dlKind_idea"]}</Badge>
                      <span className="text-sm text-muted">{fmtDay(e.at, lang)}</span>
                      {e.is_sample && <CapabilityLabel status="sample" />}
                    </div>
                    <p className="font-semibold">{t[entryKey(e) as "dlAnnounce"] ?? t[`dlKind_${e.kind}` as "dlKind_idea"]}</p>
                    {e.kind !== "announcement" && (
                      <p className="mt-1 whitespace-pre-line break-words text-sm"><span className="text-muted">{t.dlReasonLabel}: </span>{e.reason ?? t.dlNoReason}</p>
                    )}
                    {e.href && <Link href={e.href} className="mt-1 inline-flex min-h-11 items-center text-civic underline">{t.dlOpen}</Link>}
                  </Card>
                </li>
              ))}
            </ol>
          </>
        ))}
      </AsyncBlock>
      <p className="rounded-xl bg-slate-100 p-2 text-sm">{t.dlSourceNote}</p>
    </div>
  );
}
