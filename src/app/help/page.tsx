import Link from "next/link";
import TutorialGrid from "@/components/help/TutorialGrid";
import { AlertStrip, HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { cx } from "@/components/ui/cx";
import { DADU } from "@/lib/flags-dadu";
import { R2 } from "@/lib/flags-r2";
import { fmtNum } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";
import { TUTORIALS, TUTORIAL_TEXT } from "@/lib/tutorials";

export const generateMetadata = pageTitle("hpTitle");

export default async function Help() {
  const lang = await getLang();
  const t = dict[lang];
  const tv = TUTORIAL_TEXT[lang];
  // A video is listed only when the feature it teaches is on.
  const videos = TUTORIALS.filter((v) => v.for === "citizen" && (v.id !== "mina" || DADU.on) && (v.id !== "information" || R2.rti)).map((v) => v.id);
  const sections: { id: string; title: string; icon: HelpIconName }[] = [
    { id: "videos", title: tv.title, icon: "video" },
    { id: "how", title: t.hpHowTitle, icon: "question" },
    { id: "safe", title: t.hpSafetyTitle, icon: "shield" },
    { id: "official", title: t.hpOfficialTitle, icon: "globe" },
    { id: "abuse", title: t.hpReportTitle, icon: "flag" },
  ];
  const steps = [
    { title: t.hrStep1, body: t.hpHow1 },
    { title: t.hrStep2, body: t.hpHow2 },
    { title: t.hrStep3, body: t.hpHow3 },
  ];
  const contact = (
    <Link href="/help/contact" className={cx(buttonClass({ variant: "secondary", full: true }), "!rounded-full")}>
      <HelpIcon name="mail" />
      {t.hrContact}
    </Link>
  );
  const heading = "flex items-center gap-2 text-xl font-bold text-civic";
  const more = "inline-flex min-h-11 items-center text-civic underline";
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="jk-h1">{t.hpTitle}</h1>
        <p className="text-muted">{t.hrLead}</p>
      </div>
      <section id="emergency" aria-labelledby="emergency-title" className="scroll-mt-24">
        <h2 id="emergency-title" className="sr-only">{t.hpEmergencyTitle}</h2>
        <AlertStrip>{t.hpEmergencyBody}</AlertStrip>
      </section>
      <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label={t.hrToc} className="jk-toc lg:sticky lg:top-24">
          <p aria-hidden className="mb-2 hidden px-3 text-sm text-muted lg:block">{t.hrToc}</p>
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic lg:rounded-xl lg:px-3">
                  <HelpIcon name={s.icon} className="hidden size-5 lg:block" />
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-3 hidden border-t border-slate-200 pt-4 lg:block">{contact}</div>
        </nav>
        <div className="min-w-0 space-y-4">
          {DADU.on && (
            <Card tone="info">
              <div className="flex items-center gap-4">
                <img src="/illustrations/mina.svg" alt="" width={72} height={90} loading="lazy" decoding="async" className="h-[90px] w-[72px] shrink-0" />
                <div><h2 className="text-lg font-semibold text-civic">{t.ddHeroTitle}</h2><p className="text-muted">{t.ddHeroBody}</p></div>
              </div>
            </Card>
          )}
          <section id="videos" aria-labelledby="videos-title" className="jk-card scroll-mt-24 space-y-3 p-4 sm:p-5">
            <h2 id="videos-title" className={heading}><HelpIcon name="video" />{tv.title}</h2>
            <p className="text-muted">{tv.lead}</p>
            <TutorialGrid ids={videos} />
          </section>
          <section id="how" aria-labelledby="how-title" className="jk-card scroll-mt-24 space-y-3 p-4 sm:p-5">
            <h2 id="how-title" className={heading}><HelpIcon name="question" />{t.hpHowTitle}</h2>
            <ol className="grid gap-3 md:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className={cx("space-y-1 rounded-xl p-3", i === steps.length - 1 ? "jk-mint" : "jk-sand")}>
                  <p className="font-bold">{fmtNum(i + 1, lang)}. {s.title}</p>
                  <p className="text-sm">{s.body}</p>
                </li>
              ))}
            </ol>
          </section>
          <section id="safe" aria-labelledby="safe-title" className="jk-card scroll-mt-24 space-y-3 p-4 sm:p-5">
            <h2 id="safe-title" className={heading}><HelpIcon name="shield" />{t.hpSafetyTitle}</h2>
            <ul className="list-disc space-y-1.5 ps-5">{[t.hpSafety1, t.hpSafety2, t.hpSafety3].map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
          <div className="grid gap-4 sm:grid-cols-2">
            <section id="official" aria-labelledby="official-title" className="jk-card scroll-mt-24 space-y-2 p-4 sm:p-5">
              <h2 id="official-title" className="text-lg font-bold text-civic">{t.hpOfficialTitle}</h2>
              <p>{t.hpOfficialBody}</p>
            </section>
            <section id="abuse" aria-labelledby="abuse-title" className="jk-card scroll-mt-24 space-y-2 p-4 sm:p-5">
              <h2 id="abuse-title" className="text-lg font-bold text-civic">{t.hpReportTitle}</h2>
              <p>{t.hpReportBody}</p>
            </section>
          </div>
          <div className="lg:hidden">{contact}</div>
          <div className="flex flex-wrap gap-x-4">
            <Link href="/privacy" className={more}>{t.hpPrivacyLink}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
