"use client";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Button, { buttonClass } from "@/components/ui/Button";
import { cx, focusRing } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDate, fmtDay } from "@/lib/format";
import { dayGroup, type DayGroup } from "@/lib/notice-days";
import { fetchNotices, kindOf, markAllRead, markRead, noticeHref, noticeText, type ApiNotice, type Kind } from "@/lib/notifications-api";

type Filter = "all" | "unread" | "mine" | "other";
const IN_FILTER: Record<Filter, (n: ApiNotice) => boolean> = {
  all: () => true,
  unread: (n) => !n.read_at,
  mine: (n) => ["status", "reply"].includes(kindOf(n.type)),
  other: (n) => ["idea", "area"].includes(kindOf(n.type)),
};
const GROUPS: DayGroup[] = ["today", "yesterday", "week", "earlier"];

// One tint and one 2px line icon per kind.
const KIND_LOOK: Record<Kind, { tint: string; path: string }> = {
  status: { tint: "jk-chip-done", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 12.5l2.5 2.5 4.5-5" },
  reply: { tint: "jk-chip-progress", path: "M4 5h16v11H9l-5 4z" },
  idea: { tint: "jk-chip-new", path: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.5.4.5 1 .5 1.6h6c0-.6 0-1.2.5-1.6A6 6 0 0 0 12 3z" },
  area: { tint: "jk-chip-off", path: "M4 10v4h3l7 4V6l-7 4zM17.5 9a4 4 0 0 1 0 6" },
};

export default function NotificationList() {
  return <QueryProvider><ListInner /></QueryProvider>;
}

/** In-app notification centre from /me/notifications. Read state is the server's. Text is generic (reference number and a short label). */
function ListInner() {
  const t = useT();
  const lang = useLang();
  const qc = useQueryClient();
  const q = useInfiniteQuery({
    queryKey: ["notices"], queryFn: ({ pageParam }) => fetchNotices(pageParam),
    initialPageParam: undefined as string | undefined, getNextPageParam: (l) => l.next ?? undefined,
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["notices"] });
  const one = useMutation({ mutationFn: markRead, onSuccess: refresh });
  const all = useMutation({ mutationFn: markAllRead, onSuccess: refresh });
  const [filter, setFilter] = useState<Filter>("all");
  const [now] = useState(() => Date.now());
  const notices = q.data?.pages.flatMap((p) => p.items) ?? [];

  if (q.isPending) return <p role="status" className="text-muted">{t.exLoading}</p>;
  if (q.isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">
        <p>{t.ntLoadError}</p>
        <Button variant="secondary" onClick={() => void q.refetch()}>{t.exRetry}</Button>
      </div>
    );
  }
  if (notices.length === 0) return <EmptyState title={t.ntEmptyTitle} body={t.ntEmptyBody} />;

  const rows = notices.filter(IN_FILTER[filter]);
  const filters: { v: Filter; label: string }[] = [{ v: "all", label: t.nfAll }, { v: "unread", label: t.nfUnread }, { v: "mine", label: t.nfMine }, { v: "other", label: t.nfOther }];
  const heading: Record<DayGroup, string> = { today: t.nfToday, yesterday: t.nfYesterday, week: t.nfWeek, earlier: t.nfEarlier };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t.nfFilters} className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <button key={f.v} type="button" aria-pressed={filter === f.v} onClick={() => setFilter(f.v)}
              className={cx("min-h-11 rounded-full px-4 font-semibold", focusRing, filter === f.v ? "jk-seg-on bg-civic text-white" : "jk-sand")}>
              {/* A count is shown only when every notice has been loaded; otherwise it would be too low. */}
              {q.hasNextPage ? f.label : fillNum(t.nfCount, { label: f.label, n: notices.filter(IN_FILTER[f.v]).length }, lang)}
            </button>
          ))}
        </div>
        {notices.some((n) => !n.read_at) && <Button variant="secondary" className="!rounded-full" loading={all.isPending} onClick={() => all.mutate()}>{t.ntMarkAll}</Button>}
      </div>

      {rows.length === 0 && <p role="status" className="text-muted">{t.nfNone}</p>}

      {GROUPS.map((g) => {
        const inGroup = rows.filter((n) => dayGroup(n.created_at, now) === g);
        if (inGroup.length === 0) return null;
        const date = g === "today" || g === "yesterday" ? ` · ${fmtDay(inGroup[0].created_at, lang)}` : "";
        return (
          <section key={g} aria-labelledby={`nt-${g}`} className="space-y-2">
            <h2 id={`nt-${g}`} className="text-sm font-semibold text-muted">{heading[g]}{date}</h2>
            <ul className="space-y-2">
              {inGroup.map((n) => <li key={n.id}><Notice n={n} onRead={() => one.mutate(n.id)} /></li>)}
            </ul>
          </section>
        );
      })}

      {q.hasNextPage && <div className="text-center"><Button variant="secondary" className="!rounded-full" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{t.exLoadMore}</Button></div>}
    </div>
  );
}

function Notice({ n, onRead }: { n: ApiNotice; onRead: () => void }) {
  const t = useT();
  const lang = useLang();
  const isNew = !n.read_at;
  const kind = kindOf(n.type);
  const text = noticeText(n, lang);
  return (
    <article className={cx("jk-card flex gap-3 border-l-4 p-4", isNew ? "border-l-civic" : "border-l-transparent")}>
      <span aria-hidden className={cx("jk-chip flex size-11 shrink-0 items-center justify-center rounded-full", KIND_LOOK[kind].tint)}>
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={KIND_LOOK[kind].path} /></svg>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className={cx("jk-chip rounded-full px-2.5 py-0.5 font-semibold", KIND_LOOK[kind].tint)}>{t[`ntKind_${kind}` as keyof typeof t] as string}</span>
            {isNew && <span className="font-semibold text-civic"><span aria-hidden>● </span>{t.ntUnread}</span>}
            <span className="text-muted">{fmtDate(n.created_at, lang)}</span>
          </div>
          <p className="break-words font-semibold">{text.title}</p>
          {text.body && <p className="break-words text-sm text-muted">{text.body}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isNew && <Button variant="ghost" onClick={onRead}>{t.ntMarkRead}</Button>}
          <Link href={noticeHref(n)} onClick={() => { if (isNew) onRead(); }} className={cx(buttonClass({ variant: "secondary" }), "!rounded-full")}>{t.ntOpen}</Link>
        </div>
      </div>
    </article>
  );
}
