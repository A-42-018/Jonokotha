import Link from "next/link";
import { focusRing } from "@/components/ui/cx";
import { fmtDay } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { pickText, type NoticeRow } from "@/lib/notices-board";
import { ClosingDate, IssuerLine, KindChip, ListingNote, originText, StateChips } from "./parts";

/** `untitled` marks a preview of a notice being written: the title is not a link (there is no page yet), and this text stands in while it is empty. */
export function NoticeCard({ n, now, t, lang, heading: H = "h2", untitled }: { n: NoticeRow; now: Date; t: Dict; lang: Lang; heading?: "h2" | "h3"; untitled?: string }) {
  const title = pickText(lang, n.title_bn, n.title_en);
  const summary = pickText(lang, n.summary_bn, n.summary_en);
  return (
    <li className="jk-card rounded-2xl p-4 sm:p-5">
      <article className="space-y-1">
        <p className="flex flex-wrap items-center gap-2"><KindChip kind={n.kind} lang={lang} /><StateChips n={n} t={t} /></p>
        <H className="jk-h3">{untitled === undefined
          ? <Link href={`/notices/${n.ref}`} lang={title.lang} className={`inline-flex min-h-11 items-center hover:underline ${focusRing}`}>{title.text}</Link>
          : <span lang={title.text ? title.lang : undefined} className="inline-flex min-h-11 items-center">{title.text || untitled}</span>}</H>
        {summary.text && <p lang={summary.lang} className="line-clamp-3 text-ink-2">{summary.text}</p>}
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          <IssuerLine n={n} lang={lang} />
          <span className="text-muted">{n.issued_on ? `${t.ntcIssuedOn} ${fmtDay(n.issued_on, lang)}` : `${t.ntcPublished} ${fmtDay(n.published_at, lang)}`}</span>
        </p>
        <ClosingDate closesAt={n.closes_at} note={n.closing_note} now={now} t={t} lang={lang} />
        {n.state_label !== "withdrawn" && <ListingNote n={n} t={t} />}
        <p className="text-xs text-muted">{originText(n.origin, t)}</p>
      </article>
    </li>
  );
}

export default function NoticeList({ items, now, t, lang, label }: { items: NoticeRow[]; now: Date; t: Dict; lang: Lang; label: string }) {
  return <ul aria-label={label} className="grid grid-cols-[minmax(0,1fr)] gap-3">{items.map((n) => <NoticeCard key={n.ref} n={n} now={now} t={t} lang={lang} />)}</ul>;
}
