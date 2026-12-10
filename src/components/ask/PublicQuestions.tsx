"use client";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import ReportContent from "@/components/ReportContent";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import LineChip from "@/components/ui/LineChip";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fetchPublicQuestions } from "@/lib/ask-api";
import { fmtDate } from "@/lib/format";
import { fetchQuestionSupports } from "@/lib/question-support-api";
import AlsoAsk from "./AlsoAsk";
import AnswerSummary from "./AnswerSummary";

/** Questions other people asked in public (a moderator approved them), each with "report". */
export default function PublicQuestions(props: { constituency: string; signedIn: boolean }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ constituency, signedIn }: { constituency: string; signedIn: boolean }) {
  const t = useT();
  const lang = useLang();
  const q = useInfiniteQuery({
    queryKey: ["public-questions", constituency],
    queryFn: ({ pageParam }) => fetchPublicQuestions(constituency, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (l) => l.next ?? undefined,
  });
  const sup = useQuery({ queryKey: ["question-supports", constituency, signedIn], queryFn: () => fetchQuestionSupports(constituency), retry: false });
  const supBy = new Map((sup.data ?? []).map((x) => [x.ref, x]));
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <section aria-labelledby="pq" className="space-y-3">
      <div className="space-y-1">
        <h2 id="pq" className="jk-h2">{t.pqTitle}</h2>
        <p className="text-sm text-muted">{t.pqLead}</p>
        <p className="text-sm text-muted">{t.iaNote} {t.iaNoNotice}</p>
      </div>
      <AnswerSummary constituency={constituency} />
      {q.isPending && <p role="status" className="text-sm text-muted">{t.pqLoading}</p>}
      {q.isError && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm"><p>{t.pqLoadError}</p><Button variant="secondary" onClick={() => void q.refetch()}>{t.exRetry}</Button></div>}
      {q.isSuccess && rows.length === 0 && <EmptyState variant="empty" title={t.pqEmptyTitle} body={t.pqEmptyBody} />}
      <ul className="grid gap-3 md:grid-cols-2">
        {rows.map((r) => (
          <li key={r.ref} className="flex">
            <article className="jk-card flex w-full min-w-0 flex-col gap-2 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <LineChip look={r.status === "answered" ? "done" : "progress"}>{r.status === "answered" ? t.pqAnswered : t.pqWaiting}</LineChip>
                {r.is_sample && <CapabilityLabel status="sample" />}
                <span className="ml-auto text-sm text-muted">{fmtDate(r.created_at, lang)}</span>
              </div>
              <h3 className="font-semibold">{r.title}</h3>
              <p className="whitespace-pre-line break-words">{r.body}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                <AlsoAsk refId={r.ref} constituency={constituency} signedIn={signedIn} info={supBy.get(r.ref)} />
                <ReportContent type="question" refId={r.ref} signedIn={signedIn} next="/ask" />
              </div>
            </article>
          </li>
        ))}
      </ul>
      {q.hasNextPage && <Button variant="secondary" className="!rounded-full" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{t.pqMore}</Button>}
    </section>
  );
}
