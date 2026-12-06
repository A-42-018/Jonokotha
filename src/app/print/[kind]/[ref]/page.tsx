import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import PrintButton from "@/components/receipt/PrintButton";
import QrCode from "@/components/receipt/QrCode";
import { fmtDay } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };
const REF = /^[A-Za-z0-9-]{3,40}$/;

/** Noticeboard sheet for a public idea or consultation (WP 2): title, short text, date, reference and a QR to the public page. Public fields only. */
export default async function PrintNotice({ params }: PageProps<"/print/[kind]/[ref]">) {
  const { kind, ref } = await params;
  if ((kind !== "idea" && kind !== "consultation") || !REF.test(ref)) notFound();
  const lang = await getLang(), t = dict[lang];
  const sb = await supabaseServer();
  let title = "", text = "", at = "", extra = "";
  if (kind === "idea") {
    const { data } = await sb.from("public_ideas").select("ref,title,body,created_at,support_count").eq("ref", ref).maybeSingle();
    if (!data) notFound();
    title = data.title; text = data.body; at = data.created_at; extra = `${t.nbSupport}: ${data.support_count}`;
  } else {
    const { data } = await sb.from("public_consultations").select("ref,question,description,opened_at,closes_at").eq("ref", ref).maybeSingle();
    if (!data) notFound();
    title = data.question; text = data.description ?? ""; at = data.opened_at ?? data.closes_at;
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
  const url = `${origin.replace(/\/+$/, "")}/${kind === "idea" ? "ideas" : "consultations"}/${encodeURIComponent(ref)}`;
  return (
    <article className="mx-auto max-w-2xl space-y-4 bg-white p-4 print:p-0">
      <style>{`@media print{header,footer,nav{display:none!important}.jk-no-print{display:none!important}@page{size:A4;margin:16mm}}`}</style>
      <p className="text-sm font-semibold uppercase tracking-wide">{kind === "idea" ? t.nbIdea : t.nbConsult}</p>
      <h1 className="text-3xl font-bold leading-snug">{title}</h1>
      {text && <p className="whitespace-pre-line text-lg leading-relaxed">{text.slice(0, 900)}</p>}
      <p className="text-sm">{t.prRef}: {ref} · {t.prDate}: {fmtDay(at, lang)}{extra ? ` · ${extra}` : ""}</p>
      <div className="flex items-center gap-4">
        <QrCode value={url} label={t.nbJoin} size={160} />
        <p className="min-w-0 flex-1"><span className="font-medium">{t.nbJoin}</span><br /><span className="break-all text-sm">{url}</span></p>
      </div>
      <p className="jk-no-print text-sm text-muted">{t.nbPrintHint}</p>
      <PrintButton />
    </article>
  );
}
