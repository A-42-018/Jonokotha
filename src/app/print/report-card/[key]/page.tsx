import { headers } from "next/headers";
import { notFound } from "next/navigation";
import PrintButton from "@/components/receipt/PrintButton";
import QrCode from "@/components/receipt/QrCode";
import { KEY_RE } from "@/lib/constituency";
import { fillNum, fmtDay, fmtNum } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { loadReportCard, loadSheetArea, siteOrigin, type SheetRow } from "@/lib/report-card";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const clock = () => new Date();

/** One A4 sheet for a noticeboard: what was reported in the area, what is being worked on, what is solved. */
export default async function PrintReportCard({ params }: PageProps<"/print/report-card/[key]">) {
  const { key } = await params;
  if (!KEY_RE.test(key)) notFound();
  const lang = await getLang(), t = dict[lang];
  const sb = await supabaseServer();
  const area = await loadSheetArea(sb, key);
  if (area.ok && !area.data) notFound();
  const now = clock();
  const card = await loadReportCard(sb, key, now);
  if (!area.ok || !area.data || !card.ok) return <p role="alert">{t.arcFail}</p>;
  const link = `${siteOrigin(await headers())}/start/${key}?to=figures`;
  const cell = (n: number | null, hidden: string) => (n === null ? <span className="text-base">{hidden}</span> : fmtNum(n, lang));
  const rows: [string, SheetRow][] = [[t.arcRecent, card.data.recent], [t.arcAll, card.data.all]];
  return (
    <article className="jk-print-page mx-auto max-w-2xl space-y-5 bg-[#fff] p-4 text-[#000] print:p-0">
      <style>{`@media print{@page{size:A4;margin:14mm}}`}</style>
      <h1 className="text-3xl font-bold leading-snug">{fillNum(t.arcTitle, { area: lang === "en" ? area.data.nameEn : area.data.nameBn }, lang)}</h1>
      {area.data.sample && <p className="border-2 border-[#000] p-2 font-semibold">{t.arcSample}</p>}
      <p>{fillNum(t.arcPrinted, { date: fmtDay(now.toISOString(), lang) }, lang)}</p>
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b-2 border-[#000] align-bottom text-sm">
            <th scope="col" className="py-2 pe-2 text-start">{t.arcPeriod}</th>
            <th scope="col" className="px-1 py-2 text-end">{t.arcReported}</th>
            <th scope="col" className="px-1 py-2 text-end">{t.arcWorking}</th>
            <th scope="col" className="py-2 ps-1 text-end">{t.arcSolved}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, r]) => (
            <tr key={name} className="border-b border-[#000] text-3xl font-bold">
              <th scope="row" className="py-4 pe-2 text-start text-base font-semibold">{name}</th>
              <td className="px-1 py-4 text-end">{cell(r.reported, t.arcFew)}</td>
              <td className="px-1 py-4 text-end">{cell(r.working, t.arcNotShown)}</td>
              <td className="py-4 ps-1 text-end">{cell(r.solved, t.arcNotShown)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm">{t.arcWhat}</p>
      <figure className="space-y-2">
        <QrCode value={link} label={t.arcScanFigures} size={180} />
        <figcaption><span className="font-semibold">{t.arcScanFigures}</span><span className="block break-all text-sm">{link}</span></figcaption>
      </figure>
      <PrintButton />
    </article>
  );
}
