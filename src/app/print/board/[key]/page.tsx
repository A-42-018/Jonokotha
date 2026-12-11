import { headers } from "next/headers";
import { notFound } from "next/navigation";
import PrintButton from "@/components/receipt/PrintButton";
import QrCode from "@/components/receipt/QrCode";
import { printItems } from "@/lib/area-board";
import { readAreaBoard } from "@/lib/area-board-api";
import { KEY_RE } from "@/lib/constituency";
import { flagOrDemo } from "@/lib/demo-mode-server";
import { FLAGS } from "@/lib/flags";
import { fillNum, fmtDay } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { pickText } from "@/lib/notices-board";

export const dynamic = "force-dynamic";
const clock = () => new Date();

/** An A4 sheet for a union parishad board or a shop wall: the eight latest current items and a code that opens the live board. */
export default async function PrintBoard({ params }: PageProps<"/print/board/[key]">) {
  if (!(await flagOrDemo(FLAGS.notices))) notFound();
  const { key } = await params;
  if (!KEY_RE.test(key)) notFound();
  const lang = await getLang(), t = dict[lang];
  const r = await readAreaBoard(key);
  if (r.kind !== "ok") return <p role="alert">{r.kind === "planned" ? t.ntcPlannedTitle : t.ntcError}</p>;
  if (!r.data) notFound();
  const now = clock();
  const items = printItems(r.data.items, now);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
  const ours = `${origin.replace(/\/+$/, "")}/notices/area/${key}`;
  return (
    <article className="mx-auto max-w-2xl space-y-3 bg-white p-4 print:p-0">
      <style>{`@media print{header,footer,nav{display:none!important}.jk-no-print{display:none!important}@page{size:A4;margin:12mm}}`}</style>
      <h1 className="text-2xl font-bold">{fillNum(t.ntcAreaHeading, { area: lang === "en" ? r.data.name_en : r.data.name_bn }, lang)}</h1>
      <p className="text-sm">{t.ntcAreaPrintedOn} {fmtDay(now.toISOString(), lang)}</p>
      {items.length === 0 ? <p>{t.ntcAreaNone}</p> : (
        <ol className="space-y-2">
          {items.map((i) => {
            const title = pickText(lang, i.title_bn, i.title_en);
            return (
              <li key={`${i.item_type}-${i.ref}`} className="border-b border-black/20 pb-1">
                <p className="text-lg font-semibold leading-snug" lang={title.lang}>{title.text}</p>
                <p className="text-sm">
                  {lang === "en" ? i.issuer_name_en : i.issuer_name_bn} · {fmtDay(i.starts_at ?? i.published_at, lang)}
                  {i.item_type === "notice" ? ` · ${i.ref}` : ""}{i.is_demo ? ` · ${t.ntcSample}` : ""}
                </p>
              </li>
            );
          })}
        </ol>
      )}
      <figure className="space-y-1">
        <QrCode value={ours} label={t.ntcPrintScanOurs} size={140} />
        <figcaption className="text-sm"><span className="font-medium">{t.ntcPrintScanOurs}</span><span className="block break-all">{ours}</span></figcaption>
      </figure>
      <PrintButton />
    </article>
  );
}
