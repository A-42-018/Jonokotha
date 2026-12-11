import { headers } from "next/headers";
import { notFound } from "next/navigation";
import PrintButton from "@/components/receipt/PrintButton";
import QrCode from "@/components/receipt/QrCode";
import { KEY_RE } from "@/lib/constituency";
import { fmtNum } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { loadSheetArea, siteOrigin } from "@/lib/report-card";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** One A4 poster that brings a passer-by to the report form with this area already chosen. */
export default async function PrintPoster({ params }: PageProps<"/print/poster/[key]">) {
  const { key } = await params;
  if (!KEY_RE.test(key)) notFound();
  const lang = await getLang(), t = dict[lang];
  const area = await loadSheetArea(await supabaseServer(), key);
  if (area.ok && !area.data) notFound();
  if (!area.ok || !area.data) return <p role="alert">{t.arcFail}</p>;
  const link = `${siteOrigin(await headers())}/start/${key}`;
  return (
    <article className="jk-print-page mx-auto max-w-2xl space-y-5 bg-[#fff] p-4 text-center text-[#000] print:p-0">
      <style>{`@media print{@page{size:A4;margin:14mm}}`}</style>
      <h1 className="text-4xl font-bold leading-snug">{t.arcPosterTitle}</h1>
      <p className="text-2xl font-semibold">{lang === "en" ? area.data.nameEn : area.data.nameBn}</p>
      {area.data.sample && <p className="border-2 border-[#000] p-2 font-semibold">{t.arcSample}</p>}
      <ol className="mx-auto w-fit space-y-2 text-start text-xl">
        {[t.arcStep1, t.arcStep2, t.arcStep3].map((step, i) => (
          <li key={step} className="flex items-center gap-3">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-[#000] font-bold">{fmtNum(i + 1, lang)}</span>
            {step}
          </li>
        ))}
      </ol>
      <figure className="space-y-2">
        <div className="flex justify-center"><QrCode value={link} label={t.arcScanReport} size={300} /></div>
        <figcaption><span className="text-xl font-semibold">{t.arcScanReport}</span><span className="block break-all">{link}</span></figcaption>
      </figure>
      <p className="border-t-2 border-[#000] pt-3"><strong>{t.footEmergencyHead}</strong> {t.footEmergencyNote}</p>
      <PrintButton />
    </article>
  );
}
