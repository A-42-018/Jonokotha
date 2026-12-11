import PrintButton from "@/components/receipt/PrintButton";
import QrCode from "@/components/receipt/QrCode";
import type { Dict } from "@/lib/i18n";

/**
 * The noticeboard sheet: a preview that looks like the paper, in black on white in every theme, so it prints clearly on any printer.
 * Everything marked `jk-no-print` stays off the paper.
 */
export default function NoticeSheet({ t, kind, title, text, reference, date, extra, url }: {
  t: Dict;
  kind: string;
  title: string;
  text: string;
  reference: string;
  date: string;
  extra?: string;
  url: string;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <style>{`@media print{header,footer,nav{display:none!important}.jk-no-print{display:none!important}@page{size:A4;margin:16mm}}`}</style>
      <div className="jk-no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="jk-h2">{t.b6NbSheet}</p>
          <p className="text-sm text-muted">{t.b6NbBw}</p>
        </div>
        <PrintButton />
      </div>
      <article className="space-y-4 border-2 border-[#111] bg-[#fff] p-5 text-[#111] sm:p-8 print:border-0 print:p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#111] pb-3">
          <p className="font-bold">{t.b6NbBrand}</p>
          <p className="border-2 border-[#111] px-3 py-1 text-sm font-semibold uppercase tracking-wide">{kind}</p>
        </div>
        <h1 className="break-words text-3xl font-bold leading-snug">{title}</h1>
        {text && <p className="whitespace-pre-line break-words text-lg leading-relaxed">{text}</p>}
        <p className="border-2 border-[#111] px-3 py-2 text-sm font-medium">{t.prRef}: {reference} · {t.prDate}: {date}{extra ? ` · ${extra}` : ""}</p>
        <div className="flex flex-wrap items-center gap-4">
          <QrCode value={url} label={t.nbJoin} size={160} />
          <p className="min-w-0 flex-1 basis-48"><span className="font-bold">{t.nbJoin}</span><br /><span className="break-all text-sm">{url}</span></p>
        </div>
        <p className="border-t-2 border-[#111] pt-3 text-sm font-medium">{t.r2AsEmergency}</p>
      </article>
      <p className="jk-no-print text-sm text-muted">{t.nbPrintHint}</p>
    </div>
  );
}
