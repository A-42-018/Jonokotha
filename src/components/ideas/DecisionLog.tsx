"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Chip from "@/components/ui/Chip";
import { cx } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { DECISION_KINDS, entryKey, fetchDecisions, type DecisionKind } from "@/lib/decision-log-api";
import { fillNum, fmtDay } from "@/lib/format";

type Look = { tint: string; icon: HelpIconName; bar: string };
const GOOD: Look = { tint: "jk-chip-done", icon: "check", bar: "border-civic" };
const MOVING: Look = { tint: "jk-chip-progress", icon: "clock", bar: "border-teal" };
const NO: Look = { tint: "jk-rose text-danger", icon: "cross", bar: "border-danger" };
const PLAIN: Look = { tint: "jk-chip-off", icon: "bell", bar: "border-line" };
/** Colour, icon and words for what the office did. The words are always there, so colour is never the only sign. */
const LOOK: Record<string, Look> = { planned: GOOD, delivered: GOOD, followed: GOOD, under_consideration: MOVING, in_progress: MOVING, delayed: { tint: "jk-chip-new", icon: "alert", bar: "border-amber" }, declined: NO, dropped: NO, not_followed: NO };

/** Public decision log of one area: the office's own recorded decisions and reasons, from tables that already exist (WP 3). */
export default function DecisionLog(props: { constituency: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const [kind, setKind] = useState<DecisionKind | "all">("all");
  const q = useQuery({ queryKey: ["decisions", constituency, kind], queryFn: () => fetchDecisions(constituency, kind === "all" ? undefined : kind), retry: 1 });
  const pill = (on: boolean) => cx("min-h-11 rounded-full px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic", on ? "jk-seg-on bg-civic text-white" : "jk-sand");
  return (
    <div className="space-y-4">
      <p className="jk-amber-soft jk-solid flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm"><HelpIcon name="shield" className="mt-0.5 size-5" /><span>{t.dlSourceNote}</span></p>
      <div role="group" aria-label={t.dlFilter} className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={kind === "all"} onClick={() => setKind("all")} className={pill(kind === "all")}>{t.dlAll}</button>
        {DECISION_KINDS.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={pill(kind === k)}>{t[`dlKind_${k}` as "dlKind_idea"]}</button>)}
      </div>
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {q.data && (q.data.length === 0 ? <EmptyState title={t.dlEmpty} body={t.dlEmptyBody} /> : (
          <>
            <p className="text-sm text-muted">{fillNum(t.dlShown, { n: q.data.length }, lang)}</p>
            <ol className="space-y-3">
              {q.data.map((e) => {
                const look = (e.outcome && LOOK[e.outcome]) || PLAIN;
                return (
                  <li key={`${e.kind}-${e.ref}-${e.at}`}>
                    <article className={cx("jk-card space-y-2 rounded-2xl border-s-4 p-4", look.bar)}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex flex-wrap items-center gap-2">
                          <Chip tint={look.tint} icon={look.icon}>{t[entryKey(e) as "dlAnnounce"] ?? t[`dlKind_${e.kind}` as "dlKind_idea"]}</Chip>
                          <Chip tint="jk-chip-off">{t[`dlKind_${e.kind}` as "dlKind_idea"]}</Chip>
                          {e.is_sample && <CapabilityLabel status="sample" />}
                        </span>
                        <span className="text-sm text-muted">{fmtDay(e.at, lang)} · {e.ref}</span>
                      </div>
                      <h2 className="jk-h3 break-words">{e.title}</h2>
                      {e.kind !== "announcement" && (
                        <p className="whitespace-pre-line break-words"><span className="text-muted">{t.dlReasonLabel}: </span>{e.reason ?? t.dlNoReason}</p>
                      )}
                      {e.href && <Link href={e.href} className="inline-flex min-h-11 items-center text-civic underline">{t.dlOpen}</Link>}
                    </article>
                  </li>
                );
              })}
            </ol>
          </>
        ))}
      </AsyncBlock>
    </div>
  );
}
