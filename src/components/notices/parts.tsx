import Link from "next/link";
import Badge from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { FLAGS_NT } from "@/lib/flags-nt";
import { fillNum, fmtDay } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { hostOf, KIND_LABELS, LISTING_KINDS, tenderId, type NoticeKind } from "@/lib/notice-rules";
import { closingDays, type NoticeFull, type NoticeRow } from "@/lib/notices-board";

/** Small server-rendered pieces of the notice board (NT-P1). Meaning is always in words, never in colour alone. */
type P = { t: Dict; lang: Lang };

export function KindChip({ kind, lang }: { kind: NoticeKind; lang: Lang }) {
  return <Badge tone={kind === "emergency" ? "danger" : "info"}>{KIND_LABELS[kind]?.[lang] ?? kind}</Badge>;
}

export function StateChips({ n, t }: { n: Pick<NoticeRow, "is_urgent" | "state_label" | "is_demo">; t: Dict }) {
  return (
    <>
      {n.is_urgent && <Badge tone="danger">{t.ntcUrgent}</Badge>}
      {n.state_label === "withdrawn" && <Badge tone="warning">{t.ntcWithdrawn}</Badge>}
      {n.state_label === "corrected" && <Badge tone="warning">{t.ntcCorrected}</Badge>}
      {n.is_demo && <Badge tone="warning">{t.ntcSample}</Badge>}
    </>
  );
}

export function issuerHref(slug: string) {
  return FLAGS_NT.govDirectory ? `/gov/${slug}` : `/notices?body=${slug}`;
}

export function IssuerLine({ n, lang }: { n: Pick<NoticeRow, "issuer_slug" | "issuer_name_bn" | "issuer_name_en">; lang: Lang }) {
  return <Link href={issuerHref(n.issuer_slug)} className="relative z-10 inline-flex min-h-11 items-center font-medium text-civic underline">{lang === "en" ? n.issuer_name_en : n.issuer_name_bn}</Link>;
}

export function originText(origin: NoticeRow["origin"], t: Dict) {
  return origin === "office" ? t.ntcOriginOffice : origin === "admin" ? t.ntcOriginAdmin : t.ntcOriginCollector;
}

/** The closing date as the source states it, with the days left in words. */
export function ClosingDate({ closesAt, note, now, t, lang }: P & { closesAt: string | null; note: string | null; now: Date }) {
  if (!closesAt && !note) return null;
  const days = closesAt ? closingDays(closesAt, now) : null;
  const left = days === null ? "" : days < 0 ? t.ntcClosed : days === 0 ? t.ntcLastDay : fillNum(t.ntcDaysLeft, { n: days }, lang);
  return (
    <p className="text-sm">
      <span className="font-medium">{t.ntcCloses}</span> {closesAt ? fmtDay(closesAt, lang) : ""}{note ? ` ${note}` : ""}
      {left && <span className="text-muted"> · {left}</span>}
    </p>
  );
}

/** The official page. Only a plain https link is shown, with its host name, so the reader sees where it goes. */
export function OfficialLink({ url, t }: { url: string | null; t: Dict }) {
  const host = url ? hostOf(url) : null;
  if (!url || !host) return null;
  return (
    <p className="space-y-1">
      <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass()}>{t.ntcOfficial}<span className="sr-only"> ({t.ntcNewTab})</span></a>
      <span className="block break-all text-sm text-muted">{t.ntcOfficialAt} {host}</span>
    </p>
  );
}

/** What every public-service listing says: it is free and not an advertisement; a job also warns about people asking for money. */
export function ListingNote({ n, t }: { n: Pick<NoticeRow, "kind" | "title_bn" | "title_en" | "summary_bn" | "summary_en" | "memo_no">; t: Dict }) {
  if (!LISTING_KINDS.includes(n.kind)) return null;
  const tender = n.kind === "tender" ? tenderId(n.title_bn, n.title_en, n.summary_bn, n.summary_en) : null;
  return (
    <div className="space-y-1 text-sm">
      {tender && <p><span className="font-medium">{t.ntcTenderId}</span> {tender}</p>}
      {n.kind === "job_circular" && <p className="font-medium">{t.ntcJobWarn}</p>}
      <p className="text-muted">{t.ntcFree}</p>
    </div>
  );
}

export function WithdrawnBanner({ reason, t }: { reason: string | null; t: Dict }) {
  return (
    <Card tone="danger" title={t.ntcWithdrawn}>
      <p>{t.ntcWithdrawnBody}</p>
      {reason && <p className="mt-1"><span className="font-medium">{t.ntcWithdrawnWhy}</span> {reason}</p>}
    </Card>
  );
}

export function CorrectionBanner({ n, t }: { n: Pick<NoticeFull, "corrected_by" | "correction_of" | "correction_note">; t: Dict }) {
  const link = (ref: string) => <Link href={`/notices/${ref}`} className="inline-flex min-h-11 items-center font-medium text-civic underline">{ref}</Link>;
  if (!n.corrected_by && !n.correction_of) return null;
  return (
    <Card tone="warning">
      {n.corrected_by && <p>{t.ntcCorrectedBy} {link(n.corrected_by)}</p>}
      {n.correction_of && <p>{t.ntcCorrects} {link(n.correction_of)}</p>}
      {n.correction_of && n.correction_note && <p><span className="font-medium">{t.ntcCorrectionNote}</span> {n.correction_note}</p>}
    </Card>
  );
}
