import { notFound } from "next/navigation";
import LiveQuestions from "@/components/ask/LiveQuestions";
import { demoOn } from "@/lib/demo-mode-server";
import { fmtDate } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { currentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** P5-9: the questions for one meeting, refreshed while it runs. An office can show this page on a screen in the hall. */
export default async function Live({ params }: PageProps<"/live/[ref]">) {
  const { ref } = await params;
  if (!/^[A-Za-z0-9-]{3,60}$/.test(ref)) notFound();
  const lang = await getLang();
  const t = dict[lang];
  const { sb, user } = await currentUser();
  const { data: event } = await sb.from("public_area_events").select("ref,constituency_key,title,starts_at,venue_text,status,is_demo").eq("ref", ref).maybeSingle();
  if (!event || event.status !== "published") notFound();
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted">{t.lqKicker}</p>
        <h1 className="jk-h1">{event.title}</h1>
        <p className="text-muted">{fmtDate(event.starts_at, lang)}{event.venue_text && <> · {event.venue_text}</>}</p>
      </div>
      <LiveQuestions eventRef={event.ref} title={event.title} constituency={event.constituency_key} signedIn={!!user || (await demoOn())} />
    </div>
  );
}
