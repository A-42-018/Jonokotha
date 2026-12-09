"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDay } from "@/lib/format";
import { KIND_LABELS, type NoticeKind } from "@/lib/notice-rules";
import { fetchQueue, type QueueNotice } from "@/lib/notices-admin-api";
import ReviewForm from "./ReviewForm";

/** /admin/notices: collected items waiting for an administrator or moderator, newest first. */
export default function ReviewQueue() {
  return <QueryProvider><CollectedQueue /></QueryProvider>;
}

function CollectedQueue() {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState<string | null>(null);
  const q = useInfiniteQuery({
    queryKey: ["notice-queue"], queryFn: ({ pageParam }) => fetchQueue(pageParam), initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.page?.next_cursor ?? undefined,
  });
  const items: QueueNotice[] = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()} errorText={t.ncaError}>
      {items.length === 0 ? <EmptyState title={t.ncaEmpty} body={t.ncaEmptyBody} /> : (
        <div className="space-y-3">
          <ul className="space-y-3">
            {items.map((n) => (
              <li key={n.ref} className="space-y-2 rounded-xl border border-line bg-white p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="teal">{KIND_LABELS[n.kind as NoticeKind]?.[lang === "bn" ? "bn" : "en"] ?? n.kind}</Badge>
                  <Badge>{n.ref}</Badge>
                  {n.issued_on && <span className="text-sm text-muted">{fmtDay(n.issued_on, lang)}</span>}
                </div>
                <p className="break-words font-medium" lang={n.title_bn ? "bn" : "en"}>{n.title_bn ?? n.title_en}</p>
                <Button variant="secondary" aria-expanded={open === n.ref} onClick={() => setOpen(open === n.ref ? null : n.ref)}>{open === n.ref ? t.ncaClose : t.ncaReview}</Button>
                {open === n.ref && <ReviewForm noticeRef={n.ref} onDone={() => setOpen(null)} />}
              </li>
            ))}
          </ul>
          {q.hasNextPage && <Button variant="secondary" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{t.ncaMore}</Button>}
        </div>
      )}
    </AsyncBlock>
  );
}
