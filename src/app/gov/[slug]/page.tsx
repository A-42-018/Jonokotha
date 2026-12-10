import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BodyCard, bodyName, HolderCard, kindName, LoadError, SourceLine } from "@/components/gov/parts";
import StatsPanel from "@/components/gov/StatsPanel";
import FollowButtons from "@/components/notices/FollowButtons";
import NoticeList from "@/components/notices/NoticeList";
import PrintButton from "@/components/receipt/PrintButton";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { cx, focusRing } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import { BODY_TABS, parseBodyTab, type BodyDetail, type BodyTab } from "@/lib/gov-board";
import { readBody, readBodyNotices, readStats } from "@/lib/gov-public-api";
import { dict, getLang, type Dict, type Lang } from "@/lib/i18n";
import { hostOf } from "@/lib/notice-rules";
import { currentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const load = cache(readBody);
const clock = () => new Date();
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TAB_LABEL: Record<BodyTab, "gvpTabFeed" | "gvpTabStats" | "gvpTabStructure" | "gvpTabPeople"> = { feed: "gvpTabFeed", stats: "gvpTabStats", structure: "gvpTabStructure", people: "gvpTabPeople" };

export async function generateMetadata({ params }: PageProps<"/gov/[slug]">): Promise<Metadata> {
  const lang = await getLang();
  const { slug } = await params;
  const r = SLUG.test(slug) ? await load(slug) : null;
  return { title: r?.kind === "ok" && r.data ? bodyName(r.data.body, lang) : dict[lang].gvpTitle };
}

export default async function GovBodyPage({ params, searchParams }: PageProps<"/gov/[slug]">) {
  const { slug } = await params;
  if (!SLUG.test(slug) || slug.length > 80) notFound();
  const tab = parseBodyTab((await searchParams).tab);
  const lang = await getLang(), t = dict[lang];
  const r = await load(slug);
  if (r.kind === "planned") return <EmptyState as="h1" title={t.gvpPlannedTitle} body={t.gvpPlannedBody} />;
  if (r.kind === "error") return <div className="space-y-3"><h1 className="jk-h1">{t.gvpTitle}</h1><LoadError href={`/gov/${slug}`} t={t} /></div>;
  if (!r.data) notFound();
  const d = r.data, b = d.body;
  const user = await currentUser().then((c) => c.user).catch(() => null);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <style>{`@media print{header,footer,nav{display:none!important}.jk-no-print{display:none!important}}`}</style>
      <p className="jk-no-print"><Link href="/gov" className="inline-flex min-h-11 items-center text-civic underline">{t.gvpBack}</Link></p>
      <header className="space-y-2">
        <p className="flex flex-wrap gap-2"><Badge tone="info">{kindName(b.kind, t)}</Badge>{b.is_demo && <Badge tone="warning">{t.gvpSample}</Badge>}</p>
        <h1 className="jk-h1">{bodyName(b, lang)}</h1>
        {b.website_url && hostOf(b.website_url) && <p><a href={b.website_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-civic underline">{t.gvpWebsite}: {hostOf(b.website_url)}</a></p>}
        <SourceLine url={b.source_url} checked={b.source_checked_at} t={t} lang={lang} />
      </header>
      <div className="jk-no-print"><FollowButtons signedIn={!!user} body={b.slug} next={`/gov/${b.slug}`} /></div>
      <nav aria-label={t.gvpTabsAria}>
        <ul className="flex flex-wrap gap-1 border-b border-line">
          {BODY_TABS.map((x) => (
            <li key={x}><Link href={x === "feed" ? `/gov/${b.slug}` : `/gov/${b.slug}?tab=${x}`} aria-current={tab === x ? "page" : undefined}
              className={cx("inline-flex min-h-11 items-center border-b-[3px] px-3 font-medium", tab === x ? "border-civic text-civic" : "border-transparent text-ink-2 hover:underline", focusRing)}>{t[TAB_LABEL[x]]}</Link></li>
          ))}
        </ul>
      </nav>
      {tab === "feed" && <Feed slug={b.slug} t={t} lang={lang} />}
      {tab === "stats" && <Stats slug={b.slug} t={t} lang={lang} />}
      {tab === "structure" && <Structure d={d} t={t} lang={lang} />}
      {tab === "people" && <People d={d} t={t} lang={lang} />}
    </div>
  );
}

type P = { t: Dict; lang: Lang };

async function Feed({ slug, t, lang }: P & { slug: string }) {
  const r = await readBodyNotices(slug);
  if (r.kind === "error") return <LoadError href={`/gov/${slug}`} t={t} />;
  const items = r.kind === "ok" ? r.data : [];
  return (
    <div className="space-y-3">
      {items.length === 0 ? <EmptyState title={t.ntcEmptyTitle} body={t.ntcEmptyBody} /> : <NoticeList items={items} now={clock()} t={t} lang={lang} label={t.gvpTabFeed} />}
      <p><a href={`/api/v1/gov/bodies/${slug}/feed?format=atom&descendants=1&lang=${lang}`} className="inline-flex min-h-11 items-center text-sm text-civic underline">{t.gvpAtom}</a></p>
    </div>
  );
}

async function Stats({ slug, t, lang }: P & { slug: string }) {
  const r = await readStats(slug);
  if (r.kind === "planned" || (r.kind === "ok" && !r.data.stats)) return <EmptyState title={t.gvpPlannedTitle} body={t.gvpPlannedBody} />;
  if (r.kind === "error") return <LoadError href={`/gov/${slug}?tab=stats`} t={t} />;
  return (
    <div className="space-y-3">
      <StatsPanel stats={r.data.stats!} divisions={r.data.divisions} t={t} lang={lang} />
      <div className="jk-no-print"><PrintButton /></div>
    </div>
  );
}

function Structure({ d, t, lang }: P & { d: BodyDetail }) {
  return (
    <div className="space-y-3">
      {d.body.parent_slug && <p>{t.gvpParent} <Link href={`/gov/${d.body.parent_slug}`} className="inline-flex min-h-11 items-center text-civic underline">{d.body.parent_slug}</Link></p>}
      <h2 className="jk-h2">{t.gvpChildren}</h2>
      {d.children.length === 0 ? <p className="text-muted">{t.gvpNoChildren}</p> : <ul className="space-y-3">{d.children.map((c) => <BodyCard key={c.slug} b={c} t={t} lang={lang} />)}</ul>}
      {d.agencies.length > 0 && (
        <Card title={t.gvpAgencies}><ul className="space-y-1">{d.agencies.map((a) => <li key={a.key}>{bodyName(a, lang)}</li>)}</ul></Card>
      )}
    </div>
  );
}

function People({ d, t, lang }: P & { d: BodyDetail }) {
  const { current, past } = d.office_holders;
  if (!current.length && !past.length) return <p className="text-muted">{t.gvpNoPeople}</p>;
  return (
    <div className="space-y-3">
      {current.length > 0 && <><h2 className="jk-h2">{t.gvpCurrent}</h2><ul className="space-y-3">{current.map((h) => <HolderCard key={h.id} h={h} t={t} lang={lang} />)}</ul></>}
      {past.length > 0 && <><h2 className="jk-h2">{t.gvpPast}</h2><ul className="space-y-3">{past.map((h) => <HolderCard key={h.id} h={h} t={t} lang={lang} />)}</ul></>}
    </div>
  );
}
