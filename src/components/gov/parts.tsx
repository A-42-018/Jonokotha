import Link from "next/link";
import Badge from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { fmtDay } from "@/lib/format";
import type { BodyRow, HolderRow } from "@/lib/gov-board";
import type { Dict, Lang } from "@/lib/i18n";
import { hostOf } from "@/lib/notice-rules";

type P = { t: Dict; lang: Lang };
export const bodyName = (b: { name_bn: string; name_en: string }, lang: Lang) => (lang === "en" ? b.name_en : b.name_bn);
export const kindName = (kind: string, t: Dict) => (t[`gvaKind_${kind}` as keyof Dict] as string | undefined) ?? kind;
export const titleName = (title: string, t: Dict) => (t[`gvaTitle_${title}` as keyof Dict] as string | undefined) ?? title;

export function SourceLine({ url, checked, t, lang }: P & { url: string | null; checked: string | null }) {
  if (!url || !hostOf(url)) return null;
  return (
    <p className="text-sm text-muted">
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-civic underline">{t.gvpSource}: {hostOf(url)}</a>
      {checked && <span> · {t.gvpChecked} {fmtDay(checked, lang)}</span>}
    </p>
  );
}

export function BodyCard({ b, t, lang }: P & { b: Pick<BodyRow, "slug" | "kind" | "name_bn" | "name_en"> & { is_demo?: boolean } }) {
  return (
    <li className="jk-card rounded-2xl p-4">
      <p className="flex flex-wrap gap-2"><Badge>{kindName(b.kind, t)}</Badge>{b.is_demo && <Badge tone="warning">{t.gvpSample}</Badge>}</p>
      <Link href={`/gov/${b.slug}`} className="inline-flex min-h-11 items-center text-lg font-semibold text-civic underline">{bodyName(b, lang)}</Link>
    </li>
  );
}

export function HolderCard({ h, t, lang, link = true }: P & { h: HolderRow; link?: boolean }) {
  const name = lang === "en" ? h.name_en : h.name_bn;
  return (
    <Card as="li">
      <p className="flex flex-wrap gap-2"><Badge tone="info">{titleName(h.title, t)}</Badge>{h.is_demo && <Badge tone="warning">{t.gvpSample}</Badge>}</p>
      {link ? <Link href={`/gov/people/${h.id}`} className="inline-flex min-h-11 items-center text-lg font-semibold text-civic underline">{name}</Link> : <p className="text-lg font-semibold">{name}</p>}
      <p className="text-sm">{t.gvpTerm} {fmtDay(h.term_start, lang)} – {h.term_end ? fmtDay(h.term_end, lang) : t.gvpTermNow}</p>
      {h.portfolio_note && <p className="text-sm">{t.gvpPortfolio} {h.portfolio_note}</p>}
      <SourceLine url={h.source_url} checked={h.source_checked_at} t={t} lang={lang} />
    </Card>
  );
}

export function LoadError({ href, t }: { href: string; t: Dict }) {
  return (
    <div role="alert" className="space-y-2">
      <p>{t.gvpError}</p>
      <a href={href} className={buttonClass({ variant: "secondary" })}>{t.gvpRetry}</a>
    </div>
  );
}
