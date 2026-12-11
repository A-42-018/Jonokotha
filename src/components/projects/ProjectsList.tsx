"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { HelpIcon } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import ProjectStatusChip from "@/components/projects/ProjectStatusChip";
import Button from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import EmptyState from "@/components/ui/EmptyState";
import Segmented from "@/components/ui/Segmented";
import { Skeleton } from "@/components/ui/Skeleton";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDay, fmtNum } from "@/lib/format";
import { fetchProjects, PROJECT_STATUSES, type ProjectStatus } from "@/lib/projects-api";
import { safeHref } from "@/lib/safe";

export default function ProjectsList(props: { constituency: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["projects", constituency], queryFn: () => fetchProjects(constituency) });
  const [filter, setFilter] = useState<string>("all");
  if (q.isPending) return <div role="status" aria-label={t.pjLoading} className="grid gap-4 sm:grid-cols-2"><Skeleton className="h-64 w-full" /><Skeleton className="h-64 w-full" /></div>;
  if (q.isError) return <div role="alert" className="space-y-2"><p>{t.pjError}</p><Button variant="secondary" onClick={() => void q.refetch()}>{t.pjRetry}</Button></div>;
  if (q.data.length === 0) return <EmptyState variant="empty" title={t.pjEmptyTitle} body={t.pjEmptyBody} />;

  const count = (s: ProjectStatus) => q.data.filter((p) => p.status === s).length;
  // Only statuses that some project has get a pill, so a pill never leads to an empty list.
  const present = PROJECT_STATUSES.filter((s) => count(s) > 0);
  const active = present.find((s) => s === filter) ?? "all";
  const shown = active === "all" ? q.data : q.data.filter((p) => p.status === active);

  return (
    <div className="space-y-4">
      {present.length > 1 && (
        <Segmented
          legend={t.pjrFilter}
          legendHidden
          fit
          value={active}
          onChange={setFilter}
          options={[
            { value: "all", label: `${t.pjrAll} (${fmtNum(q.data.length, lang)})` },
            ...present.map((s) => ({ value: s, label: `${t[`pjSt_${s}`]} (${fmtNum(count(s), lang)})` })),
          ]}
        />
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {shown.map((p) => {
          const src = safeHref(p.source_url);
          return (
            <li key={p.ref} className="jk-card flex flex-col overflow-hidden rounded-2xl">
              {p.image_url && /^(\/demo\/|https:\/\/)/.test(p.image_url) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.image_url} alt="" loading="lazy" decoding="async" className="h-40 w-full object-cover" />
              )}
              <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <ProjectStatusChip status={p.status} />
                  <CapabilityLabel status={p.capability} />
                </div>
                <h2 className="jk-h3 break-words">{p.title}</h2>
                <dl className="space-y-0.5 text-sm">
                  {p.budget_text && <div><dt className="inline text-muted">{t.pjBudget} </dt><dd className="inline break-words font-semibold">{p.budget_text}</dd></div>}
                  {p.expected_end_date && <div><dt className="inline text-muted">{t.pjEnd} </dt><dd className="inline">{fmtDay(p.expected_end_date, lang)}</dd></div>}
                  <div><dt className="inline text-muted">{t.pjUpdated} </dt><dd className="inline">{fmtDay(p.updated_at, lang)}</dd></div>
                </dl>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 border-t border-slate-200 pt-1 text-sm">
                  <p>
                    {src && <a href={src} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-civic underline">{t.pjSource}</a>}
                    {src && p.source_checked_at && <span className="text-muted"> · {t.pjChecked} {fmtDay(p.source_checked_at, lang)}</span>}
                  </p>
                  <Link href={`/projects/${encodeURIComponent(p.ref)}`} className="ms-auto inline-flex min-h-11 items-center gap-1 font-semibold text-civic underline">
                    {t.pjOpen}
                    <HelpIcon name="arrow" className="size-4" />
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
