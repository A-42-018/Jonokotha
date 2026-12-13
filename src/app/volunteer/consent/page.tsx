import Link from "next/link";
import { notFound } from "next/navigation";
import { HelpIcon } from "@/components/help/HelpParts";
import { R2 } from "@/lib/flags-r2";
import { dict, getLang } from "@/lib/i18n";
import { VOLUNTEER_RULES } from "@/lib/release2";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("r2AsConsentTitle");

/** The paper consent sheet (F8.3): print it, read it aloud, and keep the signed copy. Texts are drafts until counsel and a native reviewer sign them off. */
export default async function Consent() {
  if (!R2.assisted) notFound();
  const lang = await getLang();
  const t = dict[lang];
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link href="/volunteer" className="inline-flex min-h-11 items-center text-civic underline print:hidden">← {t.b5AsBack}</Link>
      <div className="jk-card space-y-4 rounded-2xl p-4 sm:p-6">
        <h1 className="jk-h1">{t.r2AsConsentTitle}</h1>
        {!VOLUNTEER_RULES.reviewed && <p role="note" className="jk-amber-soft jk-solid flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm"><HelpIcon name="alert" className="mt-0.5 size-5" /><span>{t.r2AsDraft}</span></p>}
        <section aria-labelledby="consent-read" className="jk-mint rounded-2xl border-s-4 border-civic p-4">
          <h2 id="consent-read" className="text-sm font-semibold">{t.b5AsReadAloud}</h2>
          <p className="mt-1 whitespace-pre-line text-lg leading-relaxed">{VOLUNTEER_RULES.consent[lang]}</p>
        </section>
        <p>{t.r2AsMethod}: {t.r2AsMethod_signed_paper}</p>
        <div className="grid gap-8 pt-8 sm:grid-cols-2"><p className="border-t border-current pt-1">{t.r2AsConsentTitle}</p><p className="border-t border-current pt-1">{t.r2AsVolunteers}</p></div>
        <p className="text-sm font-medium">{t.r2AsEmergency}</p>
        <p className="text-sm text-muted">{VOLUNTEER_RULES.consent_version}</p>
      </div>
    </div>
  );
}
