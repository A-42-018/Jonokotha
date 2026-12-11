import { ListingNote } from "@/components/notices/parts";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import PrintButton from "@/components/receipt/PrintButton";
import QrCode from "@/components/receipt/QrCode";
import { flagOrDemo } from "@/lib/demo-mode-server";
import { FLAGS } from "@/lib/flags";
import { fmtDay } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { hostOf, KIND_LABELS } from "@/lib/notice-rules";
import { readNotice } from "@/lib/notices-api";
import { pickText } from "@/lib/notices-board";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** A4 sheet of one notice for a wall or a union parishad board, with a QR code to the official source and one to our page. */
export default async function PrintGovNotice({ params }: PageProps<"/print/notice/[ref]">) {
  if (!(await flagOrDemo(FLAGS.notices))) notFound();
  const { ref } = await params;
  const lang = await getLang(), t = dict[lang];
  const r = await readNotice(ref);
  if (r.kind !== "ok") return <p role="alert">{r.kind === "planned" ? t.ntcPlannedTitle : t.ntcError}</p>;
  if (!r.data) notFound();
  const n = r.data.notice;
  const withdrawn = n.state_label === "withdrawn";
  const title = pickText(lang, n.title_bn, n.title_en);
  const summary = pickText(lang, n.summary_bn, n.summary_en);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
  const ours = `${origin.replace(/\/+$/, "")}/notices/${n.ref}`;
  const source = !withdrawn && n.source_url && hostOf(n.source_url) ? n.source_url : null;
  return (
    <article className="mx-auto max-w-2xl space-y-4 bg-white p-4 print:p-0">
      <style>{`@media print{header,footer,nav{display:none!important}.jk-no-print{display:none!important}@page{size:A4;margin:16mm}}`}</style>
      <p className="text-sm font-semibold">{KIND_LABELS[n.kind]?.[lang] ?? n.kind} · {lang === "en" ? n.issuer_name_en : n.issuer_name_bn}</p>
      <h1 className="text-3xl font-bold leading-snug" lang={title.lang}>{title.text}</h1>
      {withdrawn && <p className="border-2 border-black p-2 text-xl font-bold">{t.ntcWithdrawnBody} {n.withdraw_reason}</p>}
      {n.state_label === "corrected" && <p className="font-bold">{t.ntcCorrectedBy} {n.corrected_by}</p>}
      {!withdrawn && summary.text && <p className="whitespace-pre-line text-lg leading-relaxed" lang={summary.lang}>{summary.text}</p>}
      {!withdrawn && n.summary_source === "ai_draft_reviewed" && <p className="text-sm">{t.ntcAiNote}</p>}
      <p className="text-sm">
        {t.ntcRef} {n.ref} · {n.issued_on ? `${t.ntcIssuedOn} ${fmtDay(n.issued_on, lang)}` : `${t.ntcPublished} ${fmtDay(n.published_at, lang)}`}
        {n.closes_at ? ` · ${t.ntcCloses} ${fmtDay(n.closes_at, lang)}` : ""}{n.is_demo ? ` · ${t.ntcSample}` : ""}
      </p>
      {!withdrawn && <ListingNote n={n} t={t} />}
      <div className="flex flex-wrap gap-8">
        {source && (
          <figure className="space-y-1">
            <QrCode value={source} label={t.ntcPrintScanSource} size={150} />
            <figcaption className="max-w-[16rem] text-sm"><span className="font-medium">{t.ntcPrintScanSource}</span><span className="block break-all">{source}</span></figcaption>
          </figure>
        )}
        <figure className="space-y-1">
          <QrCode value={ours} label={t.ntcPrintScanOurs} size={150} />
          <figcaption className="max-w-[16rem] text-sm"><span className="font-medium">{t.ntcPrintScanOurs}</span><span className="block break-all">{ours}</span></figcaption>
        </figure>
      </div>
      <PrintButton />
    </article>
  );
}
