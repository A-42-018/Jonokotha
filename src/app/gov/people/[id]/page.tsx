import Link from "next/link";
import { notFound } from "next/navigation";
import { bodyName, HolderCard, LoadError } from "@/components/gov/parts";
import StatsPanel from "@/components/gov/StatsPanel";
import NoticeList from "@/components/notices/NoticeList";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { readBody, readBodyNotices, readHolder, readStats } from "@/lib/gov-public-api";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("gvpTitle");

export const dynamic = "force-dynamic";
const clock = () => new Date();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One office holder: title, term, source, then the ministry's summary and notices, with the note that the figures are not about the person. */
export default async function OfficeHolderPage({ params }: PageProps<"/gov/people/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const lang = await getLang(), t = dict[lang];
  const r = await readHolder(id);
  if (r.kind === "planned") return <EmptyState as="h1" title={t.gvpPlannedTitle} body={t.gvpPlannedBody} />;
  if (r.kind === "error") return <div className="space-y-3"><h1 className="jk-h1">{t.gvpTitle}</h1><LoadError href={`/gov/people/${id}`} t={t} /></div>;
  if (!r.data) notFound();
  const h = r.data;
  const [body, stats, feed] = await Promise.all([readBody(h.body_slug), readStats(h.body_slug), readBodyNotices(h.body_slug)]);
  const b = body.kind === "ok" ? body.data?.body : null;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <p><Link href={`/gov/${h.body_slug}?tab=people`} className="inline-flex min-h-11 items-center text-civic underline">{b ? bodyName(b, lang) : t.gvpBack}</Link></p>
      <h1 className="jk-h1">{lang === "en" ? h.name_en : h.name_bn}</h1>
      <ul><HolderCard h={h} t={t} lang={lang} link={false} /></ul>
      {h.representative_id && <p><Link href={`/mp/${h.representative_id}`} className="inline-flex min-h-11 items-center text-civic underline">{t.gvpMpLink}</Link></p>}
      <Card tone="info"><p className="font-medium">{t.gvpNotAssessment}</p></Card>
      {stats.kind === "ok" && stats.data.stats && (
        <section aria-label={t.gvpTabStats} className="space-y-3">
          <h2 className="jk-h2">{t.gvpTabStats}</h2>
          <StatsPanel stats={stats.data.stats} divisions={null} t={t} lang={lang} />
        </section>
      )}
      {stats.kind === "error" && <LoadError href={`/gov/people/${id}`} t={t} />}
      {feed.kind === "ok" && feed.data.length > 0 && (
        <section aria-label={t.gvpTabFeed} className="space-y-3">
          <h2 className="jk-h2">{t.gvpTabFeed}</h2>
          <NoticeList items={feed.data.slice(0, 5)} now={clock()} t={t} lang={lang} label={t.gvpTabFeed} />
        </section>
      )}
    </div>
  );
}
