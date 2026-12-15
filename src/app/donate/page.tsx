import Link from "next/link";
import Card from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { dict, getLang } from "@/lib/i18n";
import { mailtoUrl, SUPPORT_EMAIL } from "@/lib/legal";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("dnTitle");

/**
 * Donate: why a gift helps, the rules a donation must keep (the same as on /funding), and how to give. There is no payment
 * method yet, so the page says so and offers an email to the team when NEXT_PUBLIC_SUPPORT_EMAIL is set; without it, it says the
 * address is not published yet instead of showing a dead button.
 */
export default async function Donate() {
  const t = dict[await getLang()];
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="jk-h1">{t.dnTitle}</h1>
      <p className="text-muted">{t.dnLead}</p>

      <Card tone="info" title={t.dnRulesTitle}>
        <ul className="list-disc space-y-1 ps-5">{[t.whfRule4, t.whfRule5, t.dnRuleOpen].map((x) => <li key={x}>{x}</li>)}</ul>
      </Card>

      <Card title={t.dnHowTitle}>
        <div className="space-y-3">
          <p>{t.dnNotOpen}</p>
          {SUPPORT_EMAIL ? (
            <>
              <p>{t.dnMail}</p>
              <a className={cx(buttonClass(), "jk-cta jk-cta-green !rounded-full")} href={mailtoUrl(SUPPORT_EMAIL, t.dnMailSubject, "")}>{t.dnMailCta}</a>
            </>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-muted">{t.dnNoContact}</p>
          )}
        </div>
      </Card>

      <Link href="/funding" className="inline-flex min-h-11 items-center text-civic underline">{t.dnFundingLink}</Link>
    </div>
  );
}
