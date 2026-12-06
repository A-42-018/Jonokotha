"use client";
import { useQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { api, ApiError } from "@/lib/api-client";
import { fillNum, fmtDay } from "@/lib/format";

interface Openers { since: string | null; roles: { role: string; opens: number; first_on: string; last_on: string }[] }

/**
 * WP 10: who (by ROLE) opened the reporter's own report. Reads the database function issue_openers, which answers only for the person who
 * filed the report. Shows no names and no time of day. Draws nothing for anyone else (not the reporter, signed out, or a demo example).
 */
export default function WhoOpened({ refId }: { refId: string }) {
  return <QueryProvider><Inner refId={refId} /></QueryProvider>;
}

function Inner({ refId }: { refId: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({
    queryKey: ["issue-openers", refId],
    queryFn: () => api<Openers>(`/issues/${encodeURIComponent(refId)}/openers`).then((r) => r.data),
    staleTime: 60_000,
    retry: (n, e) => !(e instanceof ApiError && [401, 403, 404].includes(e.status)) && n < 1,
  });
  if (q.isError && q.error instanceof ApiError && [401, 403, 404].includes(q.error.status)) return null;   // not the reporter: nothing to show
  const roles = q.data?.roles ?? [];
  const label = (r: string) => (t as unknown as Record<string, string>)[`woRole_${r}`] ?? t.woRole_staff;
  return (
    <Card title={t.woTitle}>
      <p className="text-sm text-muted">{t.woLead}</p>
      {q.isPending ? (
        <div role="status" aria-label={t.woLoading} className="mt-3"><Skeleton className="h-16 w-full" /></div>
      ) : q.isError ? (
        <div role="alert" className="mt-3 space-y-2">
          <p>{t.woError}</p>
          <Button variant="secondary" onClick={() => void q.refetch()}>{t.woRetry}</Button>
        </div>
      ) : roles.length === 0 ? (
        <p className="mt-3">{t.woEmpty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {roles.map((r) => (
            <li key={r.role} data-role={r.role} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="font-medium">{label(r.role)}</span>
              <span className="text-sm text-muted">
                {fillNum(t.woCount, { n: r.opens }, lang)}
                {" · "}
                {fillNum(t.woFirstLast, { first: fmtDay(r.first_on, lang), last: fmtDay(r.last_on, lang) }, lang)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!q.isPending && !q.isError && (
        <div className="mt-3 space-y-1 text-xs text-muted">
          {q.data?.since && <p>{fillNum(t.woSince, { day: fmtDay(q.data.since, lang) }, lang)}</p>}
          <p>{t.woNote}</p>
          {roles.length > 0 && <p>{t.woOneRole}</p>}
        </div>
      )}
    </Card>
  );
}
