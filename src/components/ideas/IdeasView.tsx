"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import Button from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import { cx, focusRing } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import Tabs from "@/components/ui/Tabs";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { ideasFor, type Idea, type IdeaTab } from "@/lib/ideas";
import { CATEGORIES, type Category } from "@/lib/categories";
import { fetchIdeasPage } from "@/lib/ideas-api";
import QueryProvider from "../QueryProvider";
import IdeaCard from "./IdeaCard";
import { pill } from "./IdeaSupport";

export default function IdeasView(props: { constituency: string; signedIn: boolean }) {
  return <QueryProvider><IdeasInner {...props} /></QueryProvider>;
}

function IdeasInner({ constituency, signedIn }: { constituency: string; signedIn: boolean }) {
  const t = useT();
  const lang = useLang();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<Category | "all">("all");
  const searchId = useId();

  // The server filters by area and category; search, tabs and "most supported" work on the pages loaded so far.
  const query = useInfiniteQuery({
    queryKey: ["ideas", constituency, category],
    queryFn: ({ pageParam }) => fetchIdeasPage(constituency, category, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });
  const ideas = useMemo<Idea[]>(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const sample = ideas.some((i) => i.sample);
  // The office's target is named above the list only when every idea that has one shares it.
  const targets = new Set(ideas.flatMap((i) => (i.threshold ? [i.threshold.target] : [])));
  const target = targets.size === 1 ? [...targets][0] : null;
  const submit = <Link href="/ideas/new" className={cx(pill, "w-full bg-civic text-white hover:bg-civic-dark sm:w-auto")}><span aria-hidden>＋</span>{t.idSubmit}</Link>;

  const panel = (tab: IdeaTab) => {
    const rows = ideasFor(ideas, tab, q, "all", (c) => t.cats[c]);
    if (query.isPending) return <p role="status" className="text-sm text-muted">{t.exLoading}</p>;
    if (rows.length === 0) {
      const filtered = q || category !== "all";
      return <EmptyState variant={filtered ? "noResults" : "empty"} title={filtered ? t.idNoResultsTitle : t.idEmptyTitle} body={filtered ? t.idNoResultsBody : t.idEmptyBody}
        action={filtered ? undefined : submit} />;
    }
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted" aria-live="polite">{fillNum(t.idCount, { n: rows.length }, lang)}</p>
        <ul className="grid gap-4 md:grid-cols-2">{rows.map((i) => <li key={i.id}><IdeaCard idea={i} signedIn={signedIn} /></li>)}</ul>
      </div>
    );
  };

  const search = (
    <form role="search" onSubmit={(e) => e.preventDefault()} className="relative">
      <label htmlFor={searchId} className="sr-only">{t.idSearch}</label>
      <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
      </svg>
      <input id={searchId} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.irSearchPlaceholder}
        className={cx("block min-h-12 w-full rounded-full border border-line bg-white pe-4 ps-12 text-base text-foreground placeholder:text-muted", focusRing)} />
    </form>
  );

  const chips = (
    <div role="group" aria-label={t.idCategory} className="-m-1 flex gap-2 overflow-x-auto p-1 md:flex-wrap">
      {(["all", ...CATEGORIES] as const).map((c) => (
        <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
          className={cx("min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold", focusRing, category === c ? "jk-seg-on bg-civic text-white" : "jk-sand hover:text-civic")}>
          {c === "all" ? t.idAll : t.cats[c]}
        </button>
      ))}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="jk-h1">{t.idTitle}</h1>
            {sample && <CapabilityLabel status="sample" />}
          </div>
          <p className="text-muted">{t.idLead}</p>
        </div>
        {submit}
      </div>
      {query.isError && (
        <div role="alert" className="jk-amber-soft flex flex-wrap items-center gap-3 rounded-xl p-3 text-sm">
          <p>{t.idLoadError}</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>{t.exRetry}</Button>
        </div>
      )}
      <div className="jk-amber-soft flex items-start gap-2 rounded-xl p-3 text-sm">
        <svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3zM9 12l2 2 4-4" />
        </svg>
        <p>
          {t.idSupportNote}
          {target !== null && ` ${fillNum(t.irThreshNote, { t: target }, lang)}`}
          {sample && <span className="block">{t.idSampleBanner}</span>}
        </p>
      </div>
      <Tabs variant="pills" label={t.idTabsAria} lead={search} below={chips} tabs={[
        { id: "popular", label: t.idTabPopular, panel: panel("popular") },
        { id: "newest", label: t.idTabNewest, panel: panel("newest") },
        { id: "review", label: t.idTabReview, panel: panel("review") },
      ]} />
      {query.hasNextPage && (
        <div className="text-center">
          <Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{t.exLoadMore}</Button>
        </div>
      )}
    </div>
  );
}
