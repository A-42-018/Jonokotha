import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertStrip, HelpIcon } from "@/components/help/HelpParts";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import LineChip from "@/components/ui/LineChip";
import PlannedPanel from "@/components/ui/PlannedPanel";
import { platformNumbers, showNumber, waLink } from "@/lib/channels-api";
import { FLAGS } from "@/lib/flags-more";
import { fmtNum } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("chnTitle");

/** WhatsApp and SMS entry points (F7.2, masterplan 7.15). Behind a flag until the provider accounts exist. Numbers come from the environment, never invented. */
export default async function Channels() {
  if (!FLAGS.channels) notFound();
  const lang = await getLang();
  const t = dict[lang];
  const n = platformNumbers();
  const wa = showNumber(n.whatsapp), sms = showNumber(n.sms);
  const link = waLink(n.whatsapp);
  const channels = [
    { id: "sms", name: t.chpChannel_sms, tag: t.hrSmsTag, look: "done", icon: "phone", body: t.hrSmsBody, numberLabel: t.chnSmsNumber, number: sms, note: t.chnLongSms, link: null },
    { id: "wa", name: t.chpChannel_whatsapp, tag: t.hrWaTag, look: "progress", icon: "chat", body: t.hrWaBody, numberLabel: t.chnWaNumber, number: wa, note: null, link },
  ] as const;
  const card = "jk-card p-4 sm:p-5";
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="jk-h1">{t.chnTitle}</h1>
          <p className="text-muted">{t.chnLead}</p>
        </div>
        <Link href="/help" className={cx(buttonClass({ variant: "secondary" }), "!rounded-full")}>
          <HelpIcon name="question" />
          {t.hrBack}
        </Link>
      </div>
      {!wa && !sms && <PlannedPanel title={t.chnPlanned} body={t.chnPlannedBody} />}
      <div className="grid gap-4 md:grid-cols-2">
        {channels.map((c) => (
          <section key={c.id} aria-labelledby={`ch-${c.id}`} className={cx(card, "flex flex-col items-start gap-3")}>
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <span className={`jk-chip jk-chip-${c.look} inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold`}>
                <HelpIcon name={c.icon} className="size-4" />
                {c.tag}
              </span>
              {!c.number && <LineChip look="new">{t.hrNotLive}</LineChip>}
            </div>
            <h2 id={`ch-${c.id}`} className="text-xl font-bold">{c.name}</h2>
            <p>{c.body}</p>
            <div className="jk-sand w-full rounded-xl p-3">
              <p className="text-sm text-muted">{c.numberLabel}</p>
              <p className="font-semibold" dir={c.number ? "ltr" : undefined}>{c.number || t.chnNoNumber}</p>
            </div>
            {c.note && <p className="text-sm text-muted">{c.note}</p>}
            {c.link && <a href={c.link} target="_blank" rel="noopener noreferrer" className={cx(buttonClass(), "jk-cta jk-cta-green !rounded-full")}>{t.chnOpenWa}</a>}
          </section>
        ))}
      </div>
      <section aria-labelledby="ch-steps" className={cx(card, "space-y-3")}>
        <h2 id="ch-steps" className="text-xl font-bold text-civic">{t.chnSteps}</h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {[t.chnStep1, t.chnStep2, t.chnStep3, t.chnStep4].map((step, i) => (
            <li key={step} className="jk-sand flex gap-3 rounded-xl p-3">
              <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-civic text-sm font-bold text-white">{fmtNum(i + 1, lang)}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="ch-safety" className={cx(card, "flex flex-col gap-4 md:flex-row md:items-center md:justify-between")}>
        <div className="space-y-1">
          <h2 id="ch-safety" className="flex items-center gap-2 font-bold"><HelpIcon name="shield" />{t.hrSafetyCost}</h2>
          <p className="text-sm text-muted">{t.chnCostNote} {t.chnPrivacy}</p>
        </div>
        <div className="flex shrink-0 flex-col gap-2">
          <Link href="/report" className={cx(buttonClass(), "jk-cta jk-cta-green !rounded-full")}>
            <HelpIcon name="plus" />
            {t.hrReportInApp}
          </Link>
          <Link href="/settings" className={cx(buttonClass({ variant: "secondary" }), "!rounded-full")}>{t.chnManage}</Link>
        </div>
      </section>
      <AlertStrip>{t.chnEmergency}</AlertStrip>
    </div>
  );
}
