import Link from "next/link";
import AskForm from "@/components/ask/AskForm";
import PublicQuestions from "@/components/ask/PublicQuestions";
import EmergencyNote from "@/components/EmergencyNote";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { cx } from "@/components/ui/cx";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { SAMPLE_FAQ } from "@/lib/ask";
import { dict, getLang } from "@/lib/i18n";
import { parseAbout } from "@/lib/question-about-api";
import { currentUser } from "@/lib/supabase/server";
import { demoOn } from "@/lib/demo-mode-server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("askTitle");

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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="jk-h1">{t.askTitle}</h1>
          <p className="text-muted">{t.askLead}</p>
        </div>
        <Link href="/ask/inbox" className={cx(buttonClass({ variant: "secondary" }), "!rounded-full")}>
          <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 13l2.5-7h11L20 13v6H4zM4 13h5l1 2h4l1-2h5" /></svg>
          {t.askInbox}
        </Link>
      </div>
      <div className="rounded-2xl border border-danger/30 bg-danger/10 px-4 py-1">
        <EmergencyNote t={t} />
      </div>
      <AskForm signedIn={signedIn} constituency={constituency} about={about} aboutLabel={about ? aboutLabel : undefined} />
      <PublicQuestions constituency={constituency} signedIn={signedIn} />
      <section aria-labelledby="faq" className="space-y-2">
        <h2 id="faq" className="jk-h2">{t.askFaqTitle}</h2>
        <p className="text-sm text-muted">{t.askFaqNote}</p>
        {/* The example questions belong to the invented area only: they are not any real office's answers. */}
        {constituency === DEMO_CONSTITUENCY.id && SAMPLE_FAQ.map((f) => (
          <Card key={f.id} as="details" className="group">
            <summary className="min-h-11 cursor-pointer py-2 font-medium">{lang === "bn" ? f.qBn : f.qEn}</summary>
            <p className="pb-2">{lang === "bn" ? f.aBn : f.aEn}</p>
          </Card>
        ))}
      </section>
    </div>
  );
}
