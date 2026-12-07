"use client";
import MetricNote from "@/components/ui/MetricNote";
import { useInfiniteQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Button, { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import StatusChip from "@/components/ui/StatusChip";
import HeatPanel from "@/components/explore/HeatPanel";
import SearchAllResults from "@/components/explore/SearchAllResults";
import { useHeat } from "@/components/explore/useHeat";
import Tabs from "@/components/ui/Tabs";
import { useLang } from "@/components/ui/useLang";
import { ApiError } from "@/lib/api-client";
import { useFollows } from "@/components/ui/useFollows";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { filterIssues, NO_FILTERS, sortIssues, type DateRange, type ExploreIssue, type Filters, type SortKey } from "@/lib/explore";
import { fillNum, fmtAgo, fmtDate, fmtNum } from "@/lib/format";
import { CATEGORIES } from "@/lib/categories";
import { type Status } from "@/lib/types";
import { fetchIssuesPage } from "@/lib/explore-api";
import { DEMO_PHOTOS } from "@/lib/demoPhotos";
import QueryProvider from "../QueryProvider";

// The map (MapLibre, ~200 KB) loads only when the map view is opened.
const ExploreMap = dynamic(() => import("./ExploreMap"), { ssr: false });
const STATUSES: Status[] = ["received", "acknowledged", "referred", "resolved"];

/** Explore issues (§7.6): list/map toggle, search, filters, sort, "data last updated". Client-side over a public list. */
export default function ExploreView({ constituency = "demo-1", signedIn = true, areaName }: { constituency?: string; signedIn?: boolean; areaName?: string }) {
  return <QueryProvider><ExploreInner constituency={constituency} signedIn={signedIn} areaName={areaName} /></QueryProvider>;
}

// Desktop (64rem and up) shows the map beside the list; smaller screens switch between them with tabs. Only one map is ever mounted.
const WIDE = "(min-width: 64rem)";
const subscribeWide = (cb: () => void) => { const m = matchMedia(WIDE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
const useWide = () => useSyncExternalStore(subscribeWide, () => matchMedia(WIDE).matches, () => false);

/** Map dot colours per status; the same colours as the status pills, with a key under the map so colour is never the only cue. */
export const STATUS_DOT: Record<Status, string> = { received: "#1d5fa8", acknowledged: "#b86e00", referred: "#0b6b6d", resolved: "#1f7a4d" };

/** A small pill-shaped native menu with a hidden label (category, date, sort). */
function PillSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }): ReactNode {
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="jk-ar-pill min-h-11 appearance-none rounded-full border border-line/50 bg-white py-1.5 ps-4 pe-9 font-semibold text-foreground shadow-sm hover:border-civic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
        {options.map((o) => <option key={o.value} value={o.value}>{o.value === "all" ? label : o.label}</option>)}
      </select>
      <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 7.5 5 5 5-5" /></svg>
    </label>
  );
}

function ExploreInner({ constituency, signedIn, areaName }: { constituency: string; signedIn: boolean; areaName?: string }) {
  const t = useT();
  const lang = useLang();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<SortKey>("latest");
  const [origin, setOrigin] = useState<{ lat: number; lng: number }>();
  const [geo, setGeo] = useState<"idle" | "busy" | "denied">("idle");
  const [selected, setSelected] = useState<string>();
  const toast = useToast();
  const { isFollowing, toggle: toggleFollow, follows } = useFollows(signedIn);
  const [now] = useState(() => Date.now());
  const AREA = constituency;
  const [heatOn, setHeatOn] = useState(false);
  const followingArea = isFollowing("area", AREA);

  // Category and date range are filtered by the server; status and text search work on what is loaded.
  const from = filters.range === "all" ? undefined : new Date(now - Number(filters.range) * 86_400_000).toISOString().slice(0, 10);
  const query = useInfiniteQuery({
    queryKey: ["issues", filters.category, from ?? "all"],
    queryFn: ({ pageParam }) => fetchIssuesPage(pageParam, filters.category, from),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });
  const heatQ = useHeat(AREA, filters.category);
  const issues = useMemo<ExploreIssue[]>(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const loadFailed = query.isError;
  const hasSample = issues.some((i) => i.sample);

  const shown = useMemo(
    () => sortIssues(filterIssues(issues, filters, now, (c) => t.cats[c], (s) => t.statuses[s]), sort, origin),
    [issues, filters, now, sort, origin, t],
  );
  const shownRefs = useMemo(() => new Set(shown.map((i) => i.ref)), [shown]);
  const updated = query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toISOString() : undefined; // when this list was fetched
  const active = filters.q || filters.category !== "all" || filters.status !== "all" || filters.range !== "all";
  // Demo reports saved without a position get their sample one (labelled in the callout); everything else keeps its own.
  const placed = useMemo(() => shown.map((i) => {
    const at = DEMO_PHOTOS[i.ref]?.at;
    return i.lat === undefined && at ? { ...i, lat: at.lat, lng: at.lng } : i;
  }), [shown]);
  const pick = placed.find((i) => i.ref === selected);
  const pickDemoPlace = !!pick && shown.find((i) => i.ref === pick.ref)?.lat === undefined && pick.lat !== undefined;
  const wide = useWide();
  // Status chip counts: everything the other filters let through, before the status filter.
  const counts = useMemo(() => {
    const base = filterIssues(issues, { ...filters, status: "all" }, now, (c) => t.cats[c], (s) => t.statuses[s]);
    const c: Record<string, number> = { all: base.length };
    for (const i of base) c[i.status] = (c[i.status] ?? 0) + 1;
    return c;
  }, [issues, filters, now, t]);

  /** Location is requested only on this explicit click (never on page load). */
  function locate() {
    if (!navigator.geolocation) { setGeo("denied"); return; }
    setGeo("busy");
    navigator.geolocation.getCurrentPosition(
      (p) => { setOrigin({ lat: p.coords.latitude, lng: p.coords.longitude }); setGeo("idle"); setSort("nearby"); },
      () => { setGeo("denied"); setSort("latest"); },
      { timeout: 10_000 },
    );
  }

  const list = shown.length === 0 ? (
    <EmptyState variant="noResults" title={t.exNoResultsTitle} body={t.exNoResultsBody} action={active ? <Button variant="secondary" onClick={() => setFilters(NO_FILTERS)}>{t.exClear}</Button> : undefined} />
  ) : (
    <ul className="space-y-3">
      {shown.map((i) => (
        <li key={i.ref}>
          <article
            onMouseEnter={wide ? () => setSelected(i.ref) : undefined}
            className={cx("jk-card jk-ar-card relative flex gap-3 p-2 transition-shadow hover:shadow-md sm:gap-4", i.ref === selected && "outline-2 outline-civic")}
          >
            {/* The public list has no photos: demo reports show a labelled stand-in photo, the rest the category illustration on a soft tint. */}
            <div className="jk-ar-thumb relative grid aspect-[4/3] w-28 shrink-0 self-start sm:self-auto place-items-center overflow-hidden rounded-xl bg-[#eef4ee] sm:w-40">
              {DEMO_PHOTOS[i.ref] ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img loading="lazy" decoding="async" src={DEMO_PHOTOS[i.ref].src} alt={DEMO_PHOTOS[i.ref].alt[lang]} width={640} height={480} className="absolute inset-0 size-full object-cover" />
                  <span className="absolute bottom-1.5 start-1.5 rounded-full bg-black/70 px-2 py-0.5 text-xs font-medium text-white">{t.arDemoPhoto}</span>
                </>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img loading="lazy" decoding="async" src={`/illustrations/home/cat-${i.category}.webp`} alt="" className="size-16 object-contain sm:size-24" />
              )}
              <span className="absolute start-1.5 top-1.5 rounded-full bg-white sm:start-auto sm:end-2 sm:top-2"><StatusChip status={i.status} label={t.statuses[i.status]} /></span>
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-3 py-1 pe-1 sm:pe-2">
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm font-medium text-ink-2">{t.cats[i.category]}</p>
                <h2 className="font-heading text-[1.0625rem] font-bold leading-snug text-foreground sm:text-lg">
                  {/* The whole card opens the report. */}
                  <Link href={`/issue/${i.ref}`} className="after:absolute after:inset-0 after:rounded-2xl hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-civic underline-offset-2">{i.title}</Link>
                </h2>
                <p className="text-sm text-muted">{[i.area, fmtAgo(i.createdAt, now, lang)].filter(Boolean).join(" • ")}</p>
                {i.sample && <CapabilityLabel status="sample" />}
              </div>
              {i.supports !== undefined && (
                <span title={fillNum(t.exSupports, { n: i.supports }, lang)} className="inline-flex shrink-0 items-center gap-1.5 self-center rounded-xl bg-brand-deep px-2.5 py-1.5 text-sm font-bold text-white">
                  <svg aria-hidden viewBox="0 0 20 20" className="size-4" fill="currentColor"><path d="M2 9.5A1.5 1.5 0 0 1 3.5 8h1A1.5 1.5 0 0 1 6 9.5v7A1.5 1.5 0 0 1 4.5 18h-1A1.5 1.5 0 0 1 2 16.5v-7ZM7.5 17V9.3c0-.5.2-1 .5-1.3l3.6-4.6a1.4 1.4 0 0 1 2.5 1.1L13.4 8H16a2 2 0 0 1 2 2.3l-1 5.6A2.5 2.5 0 0 1 14.5 18h-6a1 1 0 0 1-1-1Z" /></svg>
                  <span aria-hidden>{fmtNum(i.supports, lang)}</span>
                  <span className="sr-only">{fillNum(t.exSupports, { n: i.supports }, lang)}</span>
                </span>
              )}
            </div>
          </article>
        </li>
      ))}
    </ul>
  );

  const map = (
    <div className="space-y-3">
      <div className="relative">
        <ExploreMap issues={placed} onSelect={setSelected} selected={selected} origin={origin} heat={heatOn && heatQ.data?.kind === "ok" ? heatQ.data.data.cells : undefined} tall={wide} />
        {pick && (
          // The chosen report floats over the top of the map, like a map callout.
          <div className="jk-card absolute inset-x-3 top-3 z-10 flex items-center gap-3 p-2.5 sm:inset-x-auto sm:start-3 sm:max-w-[80%]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={DEMO_PHOTOS[pick.ref]?.src ?? `/illustrations/home/cat-${pick.category}.webp`} alt="" className={cx("size-14 shrink-0 rounded-lg bg-[#eef4ee]", DEMO_PHOTOS[pick.ref] ? "object-cover" : "object-contain p-1")} />
            <div className="min-w-0 space-y-1">
              <h3 className="font-heading font-bold leading-snug"><Link href={`/issue/${pick.ref}`} className="hover:underline">{pick.title}</Link></h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusChip status={pick.status} label={t.statuses[pick.status]} />
                {pick.sample && <CapabilityLabel status="sample" />}
                {pickDemoPlace && <span className="rounded-full bg-amber px-2 text-xs font-semibold text-ink">{t.arDemoPlace}</span>}
              </div>
              {pick.lat === undefined && <p className="text-sm text-muted">{t.arNoPlace}</p>}
            </div>
            <button type="button" onClick={() => setSelected(undefined)} aria-label={t.cpClose} className="ms-auto inline-flex size-11 shrink-0 items-center justify-center self-start rounded-full hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-civic">
              <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
        )}
      </div>
      <ul aria-label={t.arLegend} className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
        {STATUSES.map((s) => <li key={s} className="inline-flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full ring-2 ring-white" style={{ background: STATUS_DOT[s] }} />{t.statuses[s]}</li>)}
      </ul>
      {heatQ.data?.kind === "ok" && <HeatPanel data={heatQ.data.data} on={heatOn} setOn={setHeatOn} />}
      {heatQ.isError && <p role="alert" className="text-sm text-muted">{t.hmError}</p>}
      <p className="text-sm text-muted">{t.exMapApprox} {t.exMapCredit}</p>
    </div>
  );

  const chip = (value: Filters["status"], label: string) => {
    const on = filters.status === value;
    return (
      <button key={value} type="button" aria-pressed={on} onClick={() => setFilters({ ...filters, status: value })}
        className={cx("jk-ar-chip inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic",
          on ? "border-brand-deep bg-brand-deep text-white" : "border-line/50 bg-white text-foreground hover:border-civic")}>
        {label} ({fmtNum(counts[value] ?? 0, lang)})
      </button>
    );
  };

  const follow = signedIn ? (
    <Button variant={followingArea ? "success" : "secondary"} aria-pressed={followingArea} loading={toggleFollow.isPending || follows === undefined}
      aria-describedby="ar-follow-note" className="jk-ar-follow" icon={<BellIcon />}
      onClick={() => toggleFollow.mutate({ type: "area", target: AREA }, {
        onError: (e) => toast("error", e instanceof ApiError && e.status === 401 ? t.enSignIn : t.enActionFail),
      })}>
      {followingArea ? t.enFollowingArea : t.enFollowArea}
    </Button>
  ) : (
    // Signed out: there is nothing to load or toggle, so the button is a sign-in link (it used to spin forever after a 401).
    <Link href="/login?need=1&next=%2Farea" className={cx(buttonClass({ variant: "secondary" }), "jk-ar-follow gap-2")}><BellIcon />{t.enFollowArea}</Link>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {areaName && <span className="jk-ar-area rounded-xl bg-[#dff3ea] px-3 py-1.5 font-heading text-lg font-bold text-brand-deep">{areaName}</span>}
          <h1 className="jk-h1">{t.exTitle}</h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
          <form role="search" onSubmit={(e) => e.preventDefault()} className="relative min-w-0 basis-full sm:basis-auto sm:flex-1 lg:w-80 lg:flex-none">
            <label htmlFor="ar-search" className="sr-only">{t.exSearch}</label>
            <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
            <input id="ar-search" type="search" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder={t.arSearchPh}
              aria-describedby="ar-search-hint" className="min-h-12 w-full rounded-xl border border-line/60 bg-white ps-11 pe-3 text-base text-foreground shadow-sm placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-civic" />
            <span id="ar-search-hint" className="sr-only">{`${t.exSearchHint} ${t.srBanglish}`}</span>
          </form>
          <Button loading={geo === "busy"} onClick={locate} className="jk-cta jk-cta-green" icon={<svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" /></svg>}>
            {geo === "busy" ? t.exLocating : t.arLocate}
          </Button>
          {follow}
        </div>
      </div>
      <p id="ar-follow-note" className="-mt-2 text-sm text-muted lg:text-end">{followingArea ? t.enFollowAreaOn : t.enFollowLocal}</p>
      {geo === "denied" && <p role="status" className="text-sm text-muted">{t.exLocationDenied}</p>}
      {hasSample && <p className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">{t.exSampleBanner}</p>}
      {loadFailed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">
          <p>{t.exLoadError}</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>{t.exRetry}</Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t.arStatusGroup} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {chip("all", t.exAll)}
          {STATUSES.map((s) => chip(s, t.statuses[s]))}
        </div>
        <div className="flex flex-wrap gap-2">
          <PillSelect label={t.exCategory} value={filters.category} onChange={(v) => setFilters({ ...filters, category: v as Filters["category"] })}
            options={[{ value: "all", label: t.exAll }, ...CATEGORIES.map((c) => ({ value: c, label: t.cats[c] }))]} />
          <PillSelect label={t.exDate} value={filters.range} onChange={(v) => setFilters({ ...filters, range: v as DateRange })}
            options={[{ value: "all", label: t.exAll }, { value: "7", label: t.exDate7 }, { value: "30", label: t.exDate30 }, { value: "90", label: t.exDate90 }]} />
          <PillSelect label={t.exSort} value={sort} onChange={(v) => (v === "nearby" && !origin ? locate() : setSort(v as SortKey))}
            options={[{ value: "latest", label: t.exSortLatest }, { value: "updated", label: t.exSortUpdated }, { value: "nearby", label: t.exSortNearby }]} />
        </div>
      </div>

      <SearchAllResults q={filters.q} constituency={AREA} skip={shownRefs} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted" aria-live="polite">
        <span>{fillNum(t.exCount, { n: shown.length }, lang)}</span>
        {updated && <span>{fillNum(t.exUpdated, { date: fmtDate(updated, lang) }, lang)}</span>}
      </div>

      {query.isPending && <p role="status" className="text-sm text-muted">{t.exLoading}</p>}
      {wide ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.72fr)] items-start gap-6">
          <div className="space-y-4">
            {list}
            {query.hasNextPage && (
              <div className="text-center">
                <Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? t.exLoading : t.exLoadMore}</Button>
              </div>
            )}
          </div>
          <aside className="jk-card sticky top-20 p-2">{map}</aside>
        </div>
      ) : (
        <>
          <Tabs label={t.exViewAria} tabs={[{ id: "list", label: t.exViewList, panel: list }, { id: "map", label: t.exViewMap, panel: map }]} />
          {query.hasNextPage && (
            <div className="text-center">
              <Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? t.exLoading : t.exLoadMore}</Button>
            </div>
          )}
        </>
      )}
      {shown.some((i) => DEMO_PHOTOS[i.ref]) && (
        <details className="text-sm text-muted">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-civic">{t.arPhotoCredits}</summary>
          <p className="mb-2">{t.arPhotoCreditsNote}</p>
          <ul className="space-y-1">
            {shown.filter((i) => DEMO_PHOTOS[i.ref]).map((i) => {
              const p = DEMO_PHOTOS[i.ref];
              return (
                <li key={i.ref}>
                  {i.title}: <a href={p.source} target="_blank" rel="noopener noreferrer" className="underline">{p.author}</a>,{" "}
                  <a href={p.licenceUrl} target="_blank" rel="noopener noreferrer license" className="underline">{p.licence}</a>
                </li>
              );
            })}
          </ul>
        </details>
      )}
      <MetricNote id="area" period={filters.range === "all" ? t.exAll : ({ "7": t.exDate7, "30": t.exDate30, "90": t.exDate90 } as Record<string, string>)[filters.range] ?? t.exAll} updated={updated} />
    </div>
  );
}

function BellIcon() {
  return <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor"><path d="M12 2a6 6 0 0 0-6 6v3.6L4.3 15A1 1 0 0 0 5.2 16.5h13.6a1 1 0 0 0 .9-1.5L18 11.6V8a6 6 0 0 0-6-6Zm-2.5 16a2.5 2.5 0 0 0 5 0h-5Z" /></svg>;
}
