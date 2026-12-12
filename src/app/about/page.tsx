import type { Metadata } from "next";
import Link from "next/link";
import ArticleToc, { type TocItem } from "@/components/help/ArticleToc";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { cx } from "@/components/ui/cx";
import PlainSummary from "@/components/PlainSummary";
import { DADU } from "@/lib/flags-dadu";
import { dict, getLang } from "@/lib/i18n";
import { R2 } from "@/lib/flags-r2";
import { SUPPORT_EMAIL } from "@/lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  return { title: dict[await getLang()].abTitle };
}

/** About page (F5.17, masterplan 6.2): what Jonokotha is and is not, how AI and data are handled, how to reach someone. No facts beyond what the app itself does. */
export default async function About() {
  const t = dict[await getLang()];
  const list = (items: string[]) => <ul className="list-disc space-y-1.5 ps-5">{items.map((x) => <li key={x}>{x}</li>)}</ul>;
  const link = "inline-flex min-h-11 items-center text-civic underline";
  const heading = (icon: HelpIconName, text: string, tone = "text-civic") => <h2 className={cx("flex items-center gap-2 text-xl font-bold", tone)}><HelpIcon name={icon} />{text}</h2>;
  const card = "jk-card scroll-mt-24 space-y-3 p-4 sm:p-5";
  const sections: TocItem[] = [
    { id: "summary", title: t.plainTitle, icon: "check" },
    { id: "original", title: t.abDoTitle, icon: "question" },
    { id: "not", title: t.abNotTitle, icon: "alert" },
    { id: "ai", title: t.abAiTitle, icon: "spark" },
    { id: "data", title: t.abDataTitle, icon: "shield" },
    { id: "contact", title: t.abContactTitle, icon: "mail" },
  ];
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="jk-h1">{t.abTitle}</h1>
        <p className="text-muted">{t.abLead}</p>
      </div>
      <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
        <ArticleToc label={t.hrToc} items={sections} />
        <div className="min-w-0 space-y-4">
          <div id="summary" className="jk-summary scroll-mt-24">
            <PlainSummary t={t} page="about" />
          </div>
          {DADU.on && (
            <Card tone="info">
              <div className="flex items-center gap-4">
                <img src="/illustrations/mina.svg" alt="" width={72} height={90} loading="lazy" decoding="async" className="h-[90px] w-[72px] shrink-0" />
                <div><h2 className="text-lg font-semibold text-civic">{t.ddHeroTitle}</h2><p className="text-muted">{t.ddHeroBody}</p></div>
              </div>
            </Card>
          )}
          <div id="original" className="grid scroll-mt-24 gap-4 sm:grid-cols-2">
            <section className={card}>{heading("check", t.abDoTitle)}{list([t.abDo1, t.abDo2, t.abDo3, t.abDo4])}</section>
            <section id="not" className="jk-rose scroll-mt-24 space-y-3 rounded-2xl p-4 sm:p-5">{heading("alert", t.abNotTitle, "text-danger")}{list([t.abNot1, t.abNot2, t.abNot3])}</section>
          </div>
          <section id="ai" className={card}>{heading("spark", t.abAiTitle)}{list([t.abAi1, t.abAi2, t.abAi3])}</section>
          <section id="data" className={card}>{heading("shield", t.abDataTitle)}{list([t.abData1, t.abData2, t.abData3])}</section>
          <section id="contact" className={card}>
            {heading("mail", t.abContactTitle)}
            <p>{SUPPORT_EMAIL ? <>{t.abContactMail} <a className="text-civic underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></> : t.abContactNone}</p>
            <Link href="/help" className={cx(buttonClass({ variant: "secondary" }), "w-full !rounded-full sm:w-auto")}>{t.a11yHelp}</Link>
            {Object.values(R2).some(Boolean) && <p><Link href="/transparency" className={link}>{t.r2Hub}</Link></p>}
          </section>
          <nav aria-label={t.abLinks} className="flex flex-wrap gap-x-4">
            <Link href="/funding" className={link}>{t.footFunding}</Link>
            <Link href="/terms" className={link}>{t.navTerms}</Link>
            <Link href="/privacy" className={link}>{t.footPrivacy}</Link>
            <Link href="/accessibility" className={link}>{t.hvFootA11y}</Link>
          </nav>
        </div>
      </div>
    </div>
  );
}
