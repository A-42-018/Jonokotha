"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { HelpIcon } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import EmptyState from "@/components/ui/EmptyState";
import { cx } from "@/components/ui/cx";
import { useLang } from "@/components/ui/useLang";
import { useShare } from "@/components/ui/useShare";
import { useT } from "@/components/ui/useT";
import { fetchCommitment, isLate } from "@/lib/commitments-api";
import { fillNum, fmtDay } from "@/lib/format";
import { isNotFound } from "@/lib/consult-api";
import { safeHref } from "@/lib/safe";
import CommitmentStatusChip from "./CommitmentStatusChip";

// The newest step of the history is tinted by what it changed to; older steps stay plain.
const NEWEST: Record<string, string> = { delivered: "jk-mint", delayed: "jk-amber-soft", dropped: "jk-rose", in_progress: "jk-chip-progress", planned: "jk-sand" };

/** One commitment with its append-only status history and the proof the office gave (F7.7). */
export default function CommitmentDetail(props: { refId: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ refId }: { refId: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["commitment", refId], queryFn: () => fetchCommitment(refId), retry: (n, e) => !isNotFound(e) && n < 2 });
  const { share } = useShare(t, `/commitments/${refId}`, q.data?.title ?? "");
  const back = <Link href="/commitments" className="inline-flex min-h-11 items-center text-civic underline">← {t.tkBack}</Link>;
  if (q.error && isNotFound(q.error)) return <div className="space-y-3">{back}<EmptyState title={t.tkNotFound} body={t.tkNotFoundBody} /></div>;
  const c = q.data;
  const label = (s: string | null) => (s ? (t[`tkSt_${s}` as "tkSt_planned"] ?? s) : t.tkStart);
  const history = c ? [...c.history].sort((a, b) => b.created_at.localeCompare(a.created_at)) : [];
  // The day the office first reported it delivered, only while that is still its status.
  const doneOn = c?.status === "delivered" ? history.find((e) => e.to_status === "delivered" && e.from_status !== "delivered")?.created_at : undefined;
  return (
    <div className="space-y-3">
      {back}
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {c && (
          // Wide screens: the promise and its history on the left, dates and the checking note at the side. On a phone they stack in this order.
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:grid-rows-[auto_1fr] lg:items-start">
            <div className="jk-card min-w-0 space-y-2 rounded-2xl p-4 sm:p-5 lg:col-start-1">
              <div className="flex flex-wrap items-center gap-2">
                <CommitmentStatusChip status={c.status} />
                <Badge tone="teal">{t.tkLabel}</Badge>
                {c.is_sample && <CapabilityLabel status="sample" />}
                {isLate(c) && <Badge tone="warning" icon="!">{t.tkLate}</Badge>}
              </div>
              <h1 className="break-words jk-h1">{c.title}</h1>
              {c.description && <p className="whitespace-pre-line break-words">{c.description}</p>}
            </div>

            <aside className="space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <div className="jk-card space-y-2 rounded-2xl p-4">
                <h2 className="text-sm font-semibold text-muted">{t.ctrDates}</h2>
                {c.due_date && <p className="font-semibold">{fillNum(t.tkDue, { date: fmtDay(c.due_date, lang) }, lang)}</p>}
                {doneOn && <p className="font-semibold">{fillNum(t.ctrDone, { date: fmtDay(doneOn, lang) }, lang)}</p>}
                <p className="text-sm text-muted">{fillNum(t.tkUpdated, { date: fmtDay(c.updated_at, lang) }, lang)}</p>
                <Button variant="secondary" className="w-full !rounded-full" onClick={() => void share()}>{t.shareLink}</Button>
              </div>
              <div className="jk-amber-soft jk-solid space-y-1 rounded-2xl p-4 text-sm">
                <h2 className="flex items-center gap-2 font-semibold"><HelpIcon name="shield" />{t.ctrPolicy}</h2>
                <p>{t.tkNotChecked}</p>
              </div>
            </aside>

            <div className="min-w-0 space-y-4 lg:col-start-1">
              {(c.project_ref || c.idea_ref || c.announcement_ref) && (
                <section aria-labelledby="tk-links" className="jk-card rounded-2xl p-4 sm:p-5">
                  <h2 id="tk-links" className="jk-h3">{t.tkLinks}</h2>
                  <ul className="space-y-1">
                    {c.project_ref && <li><Link href={`/projects/${encodeURIComponent(c.project_ref)}`} className="inline-flex min-h-11 items-center text-civic underline">{fillNum(t.tkProject, { ref: c.project_ref }, lang)}</Link></li>}
                    {c.idea_ref && <li><Link href={`/ideas/${encodeURIComponent(c.idea_ref)}`} className="inline-flex min-h-11 items-center text-civic underline">{fillNum(t.tkIdea, { ref: c.idea_ref }, lang)}</Link></li>}
                    {c.announcement_ref && <li className="min-h-11 py-2">{fillNum(t.tkAnnouncement, { ref: c.announcement_ref }, lang)}</li>}
                  </ul>
                </section>
              )}
              <section aria-labelledby="tk-hist" className="jk-card space-y-3 rounded-2xl p-4 sm:p-5">
                <h2 id="tk-hist" className="jk-h2">{t.tkHistory}</h2>
                {history.length === 0 ? <p className="text-muted">{t.tkHistoryEmpty}</p> : (
                  <ol className="space-y-2 border-s-2 border-slate-200 ps-3">
                    {history.map((e, i) => {
                      const url = safeHref(e.evidence_url);
                      return (
                        <li key={i} className={cx("space-y-1 rounded-xl p-3", i === 0 ? NEWEST[e.to_status] ?? "jk-sand" : "jk-sand")}>
                          <p className="flex flex-wrap items-baseline justify-between gap-x-3 font-semibold">
                            <span>{fillNum(t.tkFromTo, { from: label(e.from_status), to: label(e.to_status) }, lang)}</span>
                            <span className="text-sm font-normal">{fmtDay(e.created_at, lang)}</span>
                          </p>
                          {e.note && <p className="break-words text-sm"><span className="font-semibold">{t.tkReason} </span>{e.note}</p>}
                          {e.to_status === "delivered" && (url || e.evidence_text ? (
                            <p className="break-words text-sm"><span className="font-semibold">{t.tkEvidence} </span>{e.evidence_text}{url && <> <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{t.tkEvidenceLink}</a></>}</p>
                          ) : <p className="text-sm">{t.tkNoEvidence}</p>)}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            </div>
          </div>
        )}
      </AsyncBlock>
    </div>
  );
}
