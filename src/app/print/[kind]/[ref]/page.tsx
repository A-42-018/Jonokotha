import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import NoticeSheet from "@/components/receipt/NoticeSheet";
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
  return <NoticeSheet t={t} kind={kind === "idea" ? t.nbIdea : t.nbConsult} title={title} text={text.slice(0, 900)} reference={ref} date={fmtDay(at, lang)} extra={extra} url={url} />;
}
