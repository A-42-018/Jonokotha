import Link from "next/link";
import Badge from "@/components/ui/Badge";
import { focusRing } from "@/components/ui/cx";
import type { BoardItem, Sections } from "@/lib/area-board";
import { fmtDay } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { KIND_LABELS, type NoticeKind } from "@/lib/notice-rules";
import { pickText } from "@/lib/notices-board";

/** The sections of one area's board (NT-P2), server-rendered. Only a government notice has its own page; the other items are shown whole. */
function Item({ i, t, lang }: { i: BoardItem; t: Dict; lang: Lang }) {
  const title = pickText(lang, i.title_bn, i.title_en);
  const summary = pickText(lang, i.summary_bn, i.summary_en);
  const link = `inline-flex min-h-11 items-center hover:underline ${focusRing}`;
  return (
    <li className="jk-card rounded-2xl p-4">
      <p className="flex flex-wrap items-center gap-2">
        {i.item_type === "notice" && <Badge tone="info">{KIND_LABELS[i.kind as NoticeKind]?.[lang] ?? i.kind}</Badge>}
        {i.is_demo && <Badge tone="warning">{t.ntcSample}</Badge>}
      </p>
      <h3 className="jk-h3" lang={title.lang}>{i.item_type === "notice" ? <Link href={`/notices/${i.ref}`} className={link}>{title.text}</Link> : title.text}</h3>
      {summary.text && <p lang={summary.lang} className="line-clamp-4 text-ink-2">{summary.text}</p>}
      <p className="text-sm text-muted">
        {lang === "en" ? i.issuer_name_en : i.issuer_name_bn} · {i.starts_at ? `${t.ntcAreaWhen} ${fmtDay(i.starts_at, lang)}` : `${t.ntcPublished} ${fmtDay(i.published_at, lang)}`}
      </p>
    </li>
  );
}

function Section({ title, items, empty, t, lang }: { title: string; items: BoardItem[]; empty: string; t: Dict; lang: Lang }) {
  return (
    <section aria-label={title} className="space-y-2">
      <h2 className="jk-h2">{title}</h2>
      {items.length === 0
        ? <p className="text-muted">{empty}</p>
        : <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">{items.map((i) => <Item key={`${i.item_type}-${i.ref}`} i={i} t={t} lang={lang} />)}</ul>}
    </section>
  );
}

export default function AreaBoard({ s, t, lang }: { s: Sections; t: Dict; lang: Lang }) {
  return (
    <>
      {s.alerts.length > 0 && <Section title={t.ntcAreaAlerts} items={s.alerts} empty="" t={t} lang={lang} />}
      <Section title={t.ntcAreaOffice} items={s.office} empty={t.ntcAreaNone} t={t} lang={lang} />
      <Section title={t.ntcAreaLocal} items={s.local} empty={t.ntcAreaNone} t={t} lang={lang} />
      <Section title={t.ntcAreaWider} items={s.wider} empty={t.ntcAreaNone} t={t} lang={lang} />
      <Section title={t.ntcAreaEvents} items={s.events} empty={t.ntcAreaNone} t={t} lang={lang} />
    </>
  );
}
