import Link from "next/link";
import AskForm from "@/components/ask/AskForm";
import PublicQuestions from "@/components/ask/PublicQuestions";
import EmergencyNote from "@/components/EmergencyNote";
import Card from "@/components/ui/Card";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { SAMPLE_FAQ } from "@/lib/ask";
import { dict, getLang } from "@/lib/i18n";
import { parseAbout } from "@/lib/question-about-api";
import { currentUser } from "@/lib/supabase/server";
import { demoOn } from "@/lib/demo-mode-server";

export const dynamic = "force-dynamic";

export default async function Ask(props: PageProps<"/ask">) {
  const sp = await props.searchParams;
  const about = parseAbout(sp.about);
  const aboutLabel = typeof sp.label === "string" ? sp.label.slice(0, 80) : undefined;
  const lang = await getLang();
  const t = dict[lang];
  let signedIn = false;
  try { signedIn = !!(await currentUser()).user || (await demoOn()); } catch { /* signed out */ }
  const constituency = (await getConstituencyId()) ?? DEMO_CONSTITUENCY.id;
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img loading="lazy" decoding="async" src="/illustrations/spot-ask-mp.svg" alt="" className="hidden size-24 sm:block" />
        <div className="space-y-1">
          <h1 className="jk-h1">{t.askTitle}</h1>
          <p className="text-muted">{t.askLead}</p>
          <Link href="/ask/inbox" className="inline-flex min-h-11 items-center text-civic underline">{t.askInbox}</Link>
        </div>
      </div>
      <EmergencyNote t={t} />
      <AskForm signedIn={signedIn} constituency={constituency} about={about} aboutLabel={about ? aboutLabel : undefined} />
      <PublicQuestions constituency={constituency} signedIn={signedIn} />
      <section aria-labelledby="faq" className="space-y-2">
        <h2 id="faq" className="jk-h2">{t.askFaqTitle}</h2>
        <p className="text-sm text-muted">{t.askFaqNote}</p>
        {SAMPLE_FAQ.map((f) => (
          <Card key={f.id} as="details" className="group">
            <summary className="min-h-11 cursor-pointer py-2 font-medium">{lang === "bn" ? f.qBn : f.qEn}</summary>
            <p className="pb-2">{lang === "bn" ? f.aBn : f.aEn}</p>
          </Card>
        ))}
      </section>
    </div>
  );
}
