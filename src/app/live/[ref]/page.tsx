import { notFound } from "next/navigation";
import LiveQuestions from "@/components/ask/LiveQuestions";
import { demoOn } from "@/lib/demo-mode-server";
import { fmtDate, fmtDay } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { currentUser } from "@/lib/supabase/server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("fpOcPublicTitle");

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
  // What was decided (migration 0314). Any failure, including a database without the view, simply shows nothing.
  const outcome = await sb.from("public_event_outcomes").select("decided,follow_up,published_at,is_demo").eq("event_ref", ref).maybeSingle().then((r) => (r.error ? null : r.data), () => null);
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted">{t.lqKicker}</p>
        <h1 className="jk-h1">{event.title}</h1>
        <p className="text-muted">{fmtDate(event.starts_at, lang)}{event.venue_text && <> · {event.venue_text}</>}</p>
      </div>
      {outcome && (
        <section aria-labelledby="lv-outcome" className="jk-card space-y-2 rounded-2xl p-4">
          <h2 id="lv-outcome" className="jk-h2">{t.fpOcPublicTitle}</h2>
          {outcome.is_demo && <p className="text-sm text-muted">{t.ntcSample}</p>}
          <p className="whitespace-pre-line break-words">{outcome.decided}</p>
          {outcome.follow_up && <p><strong>{t.fpOcPublicFollow}: </strong><span className="whitespace-pre-line break-words">{outcome.follow_up}</span></p>}
          <p className="text-sm text-muted">{t.fpOcPublicOn.replace("{date}", fmtDay(outcome.published_at, lang))}</p>
        </section>
      )}
      <LiveQuestions eventRef={event.ref} title={event.title} constituency={event.constituency_key} signedIn={!!user || (await demoOn())} />
    </div>
  );
}
