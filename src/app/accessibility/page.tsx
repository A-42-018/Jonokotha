import Link from "next/link";
import ArticleToc, { type TocItem } from "@/components/help/ArticleToc";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import PlainSummary from "@/components/PlainSummary";
import { fmtDay } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { POLICY_DATE, SUPPORT_EMAIL } from "@/lib/legal";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("a11yTitle");

/** Accessibility statement: the target, what is done and what is still open, in plain words (masterplan 21.6, F5.17). */
export default async function Accessibility() {
  const lang = await getLang();
  const t = dict[lang];
  const list = (items: string[]) => <ul className="list-disc space-y-1.5 ps-5">{items.map((x) => <li key={x}>{x}</li>)}</ul>;
  const heading = (icon: HelpIconName, text: string) => <h2 className="flex items-center gap-2 text-xl font-bold"><HelpIcon name={icon} />{text}</h2>;
  const report = (extra: string) => (
    <Link href="/help/contact?kind=access" className={cx(buttonClass(), "jk-cta jk-cta-green !rounded-full", extra)}>
      <HelpIcon name="chat" />
      {t.rdBarrier}
    </Link>
  );
  const sections: TocItem[] = [
    { id: "original", title: t.a11yStandardTitle, icon: "shield" },
    { id: "done", title: t.a11yDoneTitle, icon: "check" },
    { id: "open", title: t.a11yOpenTitle, icon: "clock" },
    { id: "tell", title: t.a11yTellTitle, icon: "chat" },
  ];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="jk-h1">{t.a11yTitle}</h1>
          <p className="text-muted">{t.a11yLead}</p>
        </div>
        {report("w-full sm:w-auto")}
      </div>
      <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
        <ArticleToc label={t.hrToc} items={sections} />
        <div className="min-w-0 space-y-4">
          <div className="jk-summary">
            <PlainSummary t={t} page="accessibility" />
          </div>
          <section id="original" className="jk-amber-soft jk-solid scroll-mt-24 space-y-1 rounded-2xl p-4 sm:p-5">
            {heading("shield", t.a11yStandardTitle)}
            <p>{t.a11yStandard}</p>
          </section>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <section id="done" className="jk-card scroll-mt-24 space-y-3 p-4 sm:p-5">
              {heading("check", t.a11yDoneTitle)}
              {list([t.a11yDone1, t.a11yDone2, t.a11yDone3, t.a11yDone4, t.a11yDone5, t.a11yDone6, t.a11yDone7, t.a11yDone8])}
            </section>
            <section id="open" className="jk-amber-soft jk-solid scroll-mt-24 space-y-3 rounded-2xl p-4 sm:p-5">
              {heading("clock", t.a11yOpenTitle)}
              {list([t.a11yOpen1, t.a11yOpen2, t.a11yOpen3, t.a11yOpen4, t.a11yOpen5])}
            </section>
          </div>
          <section id="tell" className="jk-card scroll-mt-24 space-y-3 p-4 sm:p-5">
            {heading("chat", t.a11yTellTitle)}
            <p>{t.a11yTell}</p>
            <p>{SUPPORT_EMAIL ? <>{t.a11yContactMail} <a className="text-civic underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></> : t.a11yContactNone}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {report("w-full sm:w-auto")}
              <Link href="/help" className="inline-flex min-h-11 items-center text-civic underline">{t.a11yHelp}</Link>
            </div>
          </section>
          <p className="text-sm text-muted">{t.a11yUpdated} {fmtDay(`${POLICY_DATE}T12:00:00+06:00`, lang)}</p>
        </div>
      </div>
    </div>
  );
}
