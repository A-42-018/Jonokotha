import { messagingReady } from "@/lib/channels-api";
import Link from "next/link";
import { HelpIcon } from "@/components/help/HelpParts";
import SupportForm from "@/components/SupportForm";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { FLAGS } from "@/lib/flags-more";
import { dict, getLang } from "@/lib/i18n";
import { SUPPORT_EMAIL } from "@/lib/legal";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("spTitle");

export default async function Contact(props?: { searchParams?: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const t = dict[await getLang()];
  // The accessibility page links here with ?kind=access, so that topic is already chosen.
  const access = (await props?.searchParams)?.kind === "access";
  const links = [
    { href: "/help", label: t.hpTitle },
    ...(FLAGS.channels && messagingReady() ? [{ href: "/help/channels", label: t.chnTitle }] : []),
    { href: "/privacy", label: t.hpPrivacyLink },
  ];
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="jk-h1">{t.spTitle}</h1>
        <p className="text-muted">{t.spLead}</p>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <SupportForm supportEmail={SUPPORT_EMAIL} initialKind={access ? "access" : undefined} />
        <aside className="space-y-4">
          <section aria-labelledby="side-report" className="jk-card space-y-3 p-4">
            <h2 id="side-report" className="text-lg font-bold">{t.hrSideTitle}</h2>
            <p className="text-sm text-muted">{t.hrSideBody}</p>
            <Link href="/report" className={cx(buttonClass({ full: true }), "jk-cta !rounded-full !bg-brick hover:!bg-brick-dark")}>
              <HelpIcon name="plus" />
              {t.hrSideCta}
            </Link>
          </section>
          <nav aria-labelledby="side-links" className="jk-card p-4">
            <h2 id="side-links" className="text-lg font-bold">{t.hrLinks}</h2>
            <ul className="mt-1">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-flex min-h-11 items-center gap-2 font-medium text-civic underline-offset-2 hover:underline">
                    <HelpIcon name="arrow" className="size-4" />
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>
    </div>
  );
}
