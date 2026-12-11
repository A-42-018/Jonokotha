import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import NoticeList from "@/components/notices/NoticeList";
import { ClosingDate, CorrectionBanner, IssuerLine, KindChip, ListingNote, OfficialLink, originText, StateChips, WithdrawnBanner } from "@/components/notices/parts";
import FollowButtons from "@/components/notices/FollowButtons";
import ReportContent from "@/components/ReportContent";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import ReadAloud from "@/components/ui/ReadAloud";
import ShareButtons from "@/components/ui/ShareButtons";
import { fillNum, fmtDay } from "@/lib/format";
import { dict, getLang, type Dict } from "@/lib/i18n";
import { readBoard, readNotice } from "@/lib/notices-api";
import { pickText } from "@/lib/notices-board";
import { currentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const load = cache(readNotice);
const clock = () => new Date();

export async function generateMetadata({ params }: PageProps<"/notices/[ref]">): Promise<Metadata> {
  const lang = await getLang();
  const r = await load((await params).ref);
  if (r.kind !== "ok" || !r.data) return { title: dict[lang].ntcTitle };
  return { title: pickText(lang, r.data.notice.title_bn, r.data.notice.title_en).text };
}

export default async function NoticePage({ params }: PageProps<"/notices/[ref]">) {
  const { ref } = await params;
  const lang = await getLang(), t = dict[lang];
  const r = await load(ref);
  if (r.kind === "planned") return <EmptyState as="h1" title={t.ntcPlannedTitle} body={t.ntcPlannedBody} />;
  if (r.kind === "error") {
    return (
      <div role="alert" className="space-y-2">
        <h1 className="jk-h1">{t.ntcTitle}</h1>
        <p>{t.ntcError}</p>
        <a href={`/notices/${encodeURIComponent(ref)}`} className={buttonClass({ variant: "secondary" })}>{t.ntcRetry}</a>
      </div>
    );
  }
  if (!r.data) notFound();
  const { notice: n, areas, files } = r.data;
  const now = clock();
  const title = pickText(lang, n.title_bn, n.title_en);
  const withdrawn = n.state_label === "withdrawn";
  const summary = pickText(lang, n.summary_bn, n.summary_en);
  const other = summary.lang === "bn" ? { text: n.summary_en, lang: "en" } : { text: n.summary_bn, lang: "bn" };
  const body = pickText(lang, n.body_bn, n.body_en);
  const places = areas.map((a) => pickText(lang, a.constituency_name_bn ?? a.unit_name_bn, a.constituency_name_en ?? a.unit_name_en).text).filter(Boolean);
  const user = await currentUser().then((c) => c.user).catch(() => null);
  const related = withdrawn ? null : await readBoard({ limit: 4, body: n.issuer_slug, period: "current" });
  const more = related?.kind === "ok" ? related.data.items.filter((x) => x.ref !== n.ref).slice(0, 3) : [];
  const path = `/notices/${n.ref}`;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <p><Link href="/notices" className="inline-flex min-h-11 items-center text-civic underline">{t.ntcBack}</Link></p>
      <article className="space-y-4">
        <header className="space-y-2">
          <p className="flex flex-wrap items-center gap-2"><KindChip kind={n.kind} lang={lang} /><StateChips n={n} t={t} /></p>
          <h1 className="jk-h1" lang={title.lang}>{title.text}</h1>
          <p className="flex flex-wrap items-center gap-x-2"><IssuerLine n={n} lang={lang} /><span className="text-sm text-muted">{originText(n.origin, t)}</span></p>
        </header>
        {withdrawn && <WithdrawnBanner reason={n.withdraw_reason} t={t} />}
        <CorrectionBanner n={n} t={t} />
        <dl className="space-y-1 text-sm">
          {n.issued_on && <Row label={t.ntcIssuedOn} value={fmtDay(n.issued_on, lang)} />}
          <Row label={t.ntcPublished} value={fmtDay(n.published_at, lang)} />
          <Row label={`${t.ntcScope}:`} value={places.length ? `${scopeName(n.scope_level, t)}: ${places.join(", ")}` : scopeName(n.scope_level, t)} />
          {n.memo_no && <Row label={t.ntcMemo} value={n.memo_no} />}
          <Row label={t.ntcRef} value={n.ref} />
        </dl>
        {!withdrawn && (
          <>
            <ClosingDate closesAt={n.closes_at} note={n.closing_note} now={now} t={t} lang={lang} />
            {summary.text && (
              <Card title={t.ntcSummary}>
                {n.summary_source === "ai_draft_reviewed" && <p className="mb-2 text-sm font-medium text-muted">{t.ntcAiNote}</p>}
                <p lang={summary.lang} className="whitespace-pre-line text-lg leading-relaxed">{summary.text}</p>
                <ReadAloud text={summary.text} what={title.text} />
                {other.text && (
                  <details className="mt-2">
                    <summary className="flex min-h-11 cursor-pointer items-center text-civic">{t.ntcSummaryOther}</summary>
                    <p lang={other.lang} className="whitespace-pre-line">{other.text}</p>
                  </details>
                )}
              </Card>
            )}
            {body.text && <Card title={t.ntcFullText}><p lang={body.lang} className="whitespace-pre-line leading-relaxed">{body.text}</p></Card>}
            <ListingNote n={n} t={t} />
            <OfficialLink url={n.source_url} t={t} />
            {n.source_checked_at && <p className="text-sm text-muted">{t.ntcChecked} {fmtDay(n.source_checked_at, lang)}</p>}
            {files.length > 0 && (
              <Card title={t.ntcFiles}>
                <ul>
                  {files.map((f, i) => (
                    <li key={f.id}>
                      <a href={`/api/v1/notices/${n.ref}/files/${f.id}`} rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-civic underline">{f.title || fillNum(t.ntcFileN, { n: i + 1 }, lang)}</a>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </>
        )}
      </article>
      {!withdrawn && (
        <>
          <FollowButtons signedIn={!!user} body={n.issuer_slug} kind={n.kind} next={path} />
          <ShareButtons path={path} text={title.text} />
          <p className="flex flex-wrap gap-4">
            <Link href={`/print/notice/${n.ref}`} className="inline-flex min-h-11 items-center text-civic underline">{t.ntcPrint}</Link>
            <a href={`/api/v1/notices/feed?body=${n.issuer_slug}&lang=${lang}`} className="inline-flex min-h-11 items-center text-civic underline">{t.ntcFeed}</a>
          </p>
        </>
      )}
      <ReportContent type="notice" refId={n.ref} signedIn={!!user} next={path} />
      {more.length > 0 && (
        <section aria-label={t.ntcRelated} className="space-y-3">
          <h2 className="jk-h2">{t.ntcRelated}</h2>
          <NoticeList items={more} now={now} t={t} lang={lang} label={t.ntcRelated} />
        </section>
      )}
    </div>
  );
}

const scopeName = (level: string, t: Dict) => (t[`ntcScope_${level}` as keyof Dict] as string | undefined) ?? level;

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex flex-wrap gap-x-2"><dt className="font-medium">{label}</dt><dd className="min-w-0 break-words">{value}</dd></div>;
}
