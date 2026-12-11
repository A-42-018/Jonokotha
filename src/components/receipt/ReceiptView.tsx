"use client";
import Button from "@/components/ui/Button";
import QrCode from "./QrCode";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDay } from "@/lib/format";
import { useShare } from "@/components/ui/useShare";

export interface ReceiptData {
  ref: string; filed_on: string;
  /** Signed verify link, or null when the server cannot sign (then no QR is drawn). */
  verify_url: string | null;
  /** Public reports only. A private report passes none of these: the receipt shows the reference and the date. */
  area?: string | null; category?: string | null; status?: string | null;
  is_public?: boolean;
}

/** The citizen's filing receipt: reference, date, (area, category, status when public), a QR to /verify, and the honest "proves filing, not truth" line. */
export default function ReceiptView({ data, panel = false }: { data: ReceiptData; panel?: boolean }) {
  const t = useT(), lang = useLang();
  const { copy } = useShare(t, `/issue/${data.ref}`, t.rcTitle);
  const printCss = `@media print{body *{visibility:hidden}#jk-receipt,#jk-receipt *{visibility:visible}#jk-receipt{position:absolute;left:0;top:0;width:100%;border:0}.jk-no-print{display:none!important}}`;
  // The "report sent" screen: a mint panel with the title and date on top, a large QR, and the copy and print actions under it.
  if (panel) {
    const act = "jk-no-print inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line/50 bg-white px-3 text-sm font-semibold text-foreground hover:border-civic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";
    return (
      <section id="jk-receipt" aria-labelledby="jk-receipt-h" className="jk-sn-receipt overflow-hidden rounded-2xl border border-civic/30 bg-[#eaf5ef] text-start">
        <style>{printCss}</style>
        <div className="flex items-center justify-between gap-3 border-b border-civic/20 bg-white/60 px-4 py-3 jk-sn-receipt-head">
          <h2 id="jk-receipt-h" className="font-heading text-lg font-bold">{t.rcTitle}</h2>
          <p className="text-[0.9375rem] text-ink-2"><span className="sr-only">{t.rcDate}: </span>{fmtDay(data.filed_on, lang)}</p>
        </div>
        <div className="space-y-3 p-4">
          {data.is_public === false && <p className="text-sm">{t.rcPrivateNote}</p>}
          {data.verify_url ? (
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start lg:flex-col lg:items-center">
              <div className="shrink-0 rounded-xl bg-[#fff] p-3 shadow-sm"><QrCode value={data.verify_url} label={t.rcQrAlt} size={148} /></div>
              <div className="w-full space-y-3 text-center sm:text-start lg:text-center">
                <p className="font-semibold">{t.snScan}</p>
                <div className="flex flex-wrap justify-center gap-2 sm:justify-start lg:justify-center">
                  <button type="button" className={act} onClick={() => void copy(data.verify_url!)}>
                    <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>{t.copyLink}
                  </button>
                  <button type="button" className={act} onClick={() => window.print()}>
                    <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></svg>{t.snPrint}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm">{t.rcNotSigned}</p>
              <button type="button" className={act} onClick={() => window.print()}>
                <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></svg>{t.snPrint}
              </button>
            </div>
          )}
          <p className="flex items-start justify-center gap-1.5 text-sm text-ink-2 sm:justify-start lg:justify-center">
            <svg aria-hidden viewBox="0 0 24 24" className="mt-1 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            <span>{t.snNoPersonal}</span>
          </p>
          <p className="text-xs text-muted">{t.rcProves}</p>
        </div>
      </section>
    );
  }
  const row = (k: string, v: string) => <div className="flex justify-between gap-3 border-b border-slate-200 py-1.5 text-sm"><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>;
  return (
    <section id="jk-receipt" aria-labelledby="jk-receipt-h" className="space-y-3 rounded-2xl border border-slate-300 bg-white p-4">
      <style>{printCss}</style>
      <h2 id="jk-receipt-h" className="jk-h3">{t.rcTitle}</h2>
      <dl>
        {row(t.rcRef, data.ref)}
        {row(t.rcDate, fmtDay(data.filed_on, lang))}
        {data.is_public && data.area ? row(t.rcArea, data.area) : null}
        {data.is_public && data.category ? row(t.rcCategory, data.category) : null}
        {data.is_public && data.status ? row(t.rcStatus, data.status) : null}
      </dl>
      {data.is_public === false && <p className="text-sm">{t.rcPrivateNote}</p>}
      {data.verify_url ? (
        <div className="flex flex-wrap items-center gap-3">
          <QrCode value={data.verify_url} label={t.rcQrAlt} />
          <p className="min-w-0 flex-1 text-sm"><span className="font-medium">{t.rcScan}</span><br /><a href={data.verify_url} className="break-all text-civic underline">{data.verify_url}</a></p>
        </div>
      ) : <p className="text-sm">{t.rcNotSigned}</p>}
      <p className="text-sm">{t.rcProves}</p>
      <p className="text-sm text-muted">{t.rcNoPersonal}</p>
      <Button className="jk-no-print" variant="secondary" onClick={() => window.print()}>{t.rcPrint}</Button>
    </section>
  );
}
