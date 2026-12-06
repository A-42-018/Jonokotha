"use client";
import Button from "@/components/ui/Button";
import QrCode from "./QrCode";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDay } from "@/lib/format";

export interface ReceiptData {
  ref: string; filed_on: string;
  /** Signed verify link, or null when the server cannot sign (then no QR is drawn). */
  verify_url: string | null;
  /** Public reports only. A private report passes none of these: the receipt shows the reference and the date. */
  area?: string | null; category?: string | null; status?: string | null;
  is_public?: boolean;
}

/** The citizen's filing receipt: reference, date, (area, category, status when public), a QR to /verify, and the honest "proves filing, not truth" line. */
export default function ReceiptView({ data }: { data: ReceiptData }) {
  const t = useT(), lang = useLang();
  const row = (k: string, v: string) => <div className="flex justify-between gap-3 border-b border-slate-200 py-1.5 text-sm"><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>;
  return (
    <section id="jk-receipt" aria-labelledby="jk-receipt-h" className="space-y-3 rounded-2xl border border-slate-300 bg-white p-4">
      <style>{`@media print{body *{visibility:hidden}#jk-receipt,#jk-receipt *{visibility:visible}#jk-receipt{position:absolute;left:0;top:0;width:100%;border:0}.jk-no-print{display:none!important}}`}</style>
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
