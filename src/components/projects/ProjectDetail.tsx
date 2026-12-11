"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import Button from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import EmptyState from "@/components/ui/EmptyState";
import PlannedPanel from "@/components/ui/PlannedPanel";
import ReadAloud from "@/components/ui/ReadAloud";
import FollowProject from "@/components/projects/FollowProject";
import ProjectBudgetLines from "@/components/projects/ProjectBudgetLines";
import QuestionsAbout from "@/components/ask/QuestionsAbout";
import ProjectFeedback from "@/components/projects/ProjectFeedback";
import ProjectCheckins from "@/components/projects/ProjectCheckins";
import ProjectStatusChip from "@/components/projects/ProjectStatusChip";
import { cx } from "@/components/ui/cx";
import { Skeleton } from "@/components/ui/Skeleton";
import { useLang } from "@/components/ui/useLang";
import { useShare } from "@/components/ui/useShare";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { fillNum, fmtDay, fmtNum } from "@/lib/format";
import { fetchProject, milestoneSummary, type MilestoneStatus } from "@/lib/projects-api";
import { safeHref } from "@/lib/safe";

// Each step's box: a tint and an icon beside the words, so the state never rests on colour alone.
const STEP: Record<MilestoneStatus, { box: string; icon: HelpIconName }> = {
  done: { box: "jk-mint", icon: "check" },
  delayed: { box: "jk-amber-soft", icon: "alert" },
  pending: { box: "jk-sand", icon: "circle" },
};

export default function ProjectDetail(props: { refId: string; signedIn?: boolean; loginHref?: string; budgetHref?: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ refId, signedIn = false, loginHref = "/login", budgetHref }: { refId: string; signedIn?: boolean; loginHref?: string; budgetHref?: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["project", refId], queryFn: () => fetchProject(refId), retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2 });
  const { share } = useShare(t, `/projects/${refId}`, q.data?.title ?? "");
  const back = <Link href="/projects" className="inline-flex min-h-11 items-center text-civic underline">← {t.pdBack}</Link>;

  if (q.isPending) return <div role="status" aria-label={t.pdLoading} className="space-y-3">{back}<Skeleton className="h-10 w-2/3" /><Skeleton className="h-32 w-full" /></div>;
  if (q.isError) {
    if (q.error instanceof ApiError && q.error.status === 404) return <div className="space-y-3">{back}<EmptyState variant="empty" as="h1" title={t.pdNotFoundTitle} body={t.pdNotFoundBody} /></div>;
    return (
      <div role="alert" className="space-y-3">{back}
        <p>{q.error instanceof ApiError && q.error.isNetwork ? t.pdOffline : t.pdError}</p>
        <Button variant="secondary" onClick={() => void q.refetch()}>{t.pdRetry}</Button>
      </div>
    );
  }

  const p = q.data;
  const src = safeHref(p.source_url);
  const ms = milestoneSummary(p.milestones);
  // Wide screens: the story and progress on the left, money and follow at the side. On a phone they stack in this order.
  return (
    <div className="space-y-3">
      {back}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <div className="jk-card min-w-0 overflow-hidden rounded-2xl lg:col-start-1">
          {p.image_url && /^(\/demo\/|https:\/\/)/.test(p.image_url) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image_url} alt="" loading="lazy" decoding="async" className="h-48 w-full object-cover sm:h-64" />
          )}
          <div className="space-y-2 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <ProjectStatusChip status={p.status} />
              <CapabilityLabel status={p.capability} />
              <p className="ms-auto text-sm text-muted">{t.pdUpdated} {fmtDay(p.updated_at, lang)}</p>
            </div>
            <h1 className="break-words jk-h1">{p.title}</h1>
            <section aria-labelledby="pd-about" className="space-y-2">
              <h2 id="pd-about" className="sr-only">{t.pdAbout}</h2>
              <p className="whitespace-pre-line break-words">{p.description || t.pdNoDescription}</p>
              {p.description && <ReadAloud text={p.description} what={t.raWhatProject} />}
              <dl className="flex flex-wrap gap-x-5 gap-y-0.5 text-sm">
                {p.start_date && <div><dt className="inline text-muted">{t.pdStart} </dt><dd className="inline">{fmtDay(p.start_date, lang)}</dd></div>}
                {p.expected_end_date && <div><dt className="inline text-muted">{t.pdEnd} </dt><dd className="inline">{fmtDay(p.expected_end_date, lang)}</dd></div>}
              </dl>
            </section>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <section aria-labelledby="pd-budget" className="jk-card space-y-2 rounded-2xl p-4">
            <h2 id="pd-budget" className="text-sm font-semibold text-muted">{t.pdBudgetTitle}</h2>
            {p.budget_text ? <p className="break-words text-xl font-bold">{p.budget_text}</p> : <p className="text-muted">{t.pdNoBudget}</p>}
            <p className="text-sm text-muted">{t.pdBudgetNote}</p>
            <p className="text-sm">
              {src ? <a href={src} target="_blank" rel="noopener noreferrer" className="text-civic underline">{t.pdSourceOpen}</a> : <span className="text-muted">{t.pdNoSource}</span>}
              {" · "}
              {p.source_checked_at ? <span>{t.pdChecked} {fmtDay(p.source_checked_at, lang)}</span> : <span className="text-muted">{t.pdUnchecked}</span>}
            </p>
            {budgetHref && <ProjectBudgetLines refId={refId} />}
            {budgetHref && <p><Link href={budgetHref} className="inline-flex min-h-11 items-center text-civic underline">{t.r2BgTitle}</Link></p>}
            <div className="flex flex-col gap-2 border-t border-slate-200 pt-3">
              <FollowProject refId={refId} signedIn={signedIn} loginHref={loginHref} />
              <Button variant="secondary" className="w-full !rounded-full" onClick={() => void share()}>{t.shareLink}</Button>
            </div>
          </section>
        </aside>

        <div className="min-w-0 space-y-4 lg:col-start-1">
          <section aria-labelledby="pd-ms" className="jk-card space-y-3 rounded-2xl p-4 sm:p-5">
            <h2 id="pd-ms" className="jk-h2">{t.pdMilestones}</h2>
            {ms.total === 0 ? <p className="text-muted">{t.pdMsEmpty}</p> : (
              <>
                <p aria-live="polite" className="text-sm">
                  {fillNum(t.pdMsProgress, { done: ms.done, total: ms.total }, lang)}
                  {ms.delayed > 0 && <span className="text-amber-900"> · {fillNum(t.pdMsDelayedCount, { n: ms.delayed }, lang)}</span>}
                </p>
                {/* The share of steps the office marked done; the line above says the same in words. */}
                <div aria-hidden className="jk-track h-2 overflow-hidden rounded-full">
                  <div className="h-full rounded-full bg-civic" style={{ width: `${(ms.done / ms.total) * 100}%` }} />
                </div>
                <ol className="grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
                  {ms.sorted.map((m, i) => (
                    <li key={m.id} className={cx("space-y-1 rounded-xl p-3 text-sm", STEP[m.status].box)}>
                      <p className="flex items-center gap-1.5 font-semibold">
                        <HelpIcon name={STEP[m.status].icon} className="size-4" />
                        {fmtNum(i + 1, lang)}. {t[`pdMs_${m.status}`]}
                      </p>
                      <h3 className="break-words text-base font-bold">{m.title}</h3>
                      {m.due_date && <p>{t.pdDue} {fmtDay(m.due_date, lang)}</p>}
                      {m.status === "done" && m.completed_at && <p>{t.pdDoneOn} {fmtDay(m.completed_at, lang)}</p>}
                      {m.status === "delayed" && <p><span className="font-semibold">{t.pdDelayReason} </span>{m.note || t.pdDelayNoNote}</p>}
                      {m.status !== "delayed" && m.note && <p><span className="font-semibold">{t.pdNote} </span>{m.note}</p>}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>

          {p.status === "completed" && (
            <>
              <PlannedPanel title={t.pdEvidenceTitle} body={t.pdEvidenceBody} />
              <ProjectFeedback refId={refId} signedIn={signedIn} loginHref={loginHref} />
            </>
          )}
          <ProjectCheckins refId={refId} signedIn={signedIn} loginHref={loginHref} />
          <QuestionsAbout about={{ kind: "project", ref: refId }} label={p.title} />
        </div>
      </div>
    </div>
  );
}
