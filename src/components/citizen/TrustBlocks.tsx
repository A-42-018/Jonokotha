import Link from "next/link";
import type { Dict } from "@/lib/i18n";
import { SUPPORT_EMAIL } from "@/lib/legal";

/** WP 7: trust band (U2), channels explainer (U6) and FAQ with "stuck?" (U10). Server components; every claim here is true of the build today. */
export function TrustBand({ t }: { t: Dict }) {
  const cards = [[t.tuTrust1, t.tuTrust1Body], [t.tuTrust2, t.tuTrust2Body], [t.tuTrust3, t.tuTrust3Body]] as const;
  return (
    <section aria-labelledby="home-trust" className="space-y-4">
      <h2 id="home-trust" className="jk-h2">{t.tuTrustTitle}</h2>
      <ul className="grid gap-3 md:grid-cols-3">
        {cards.map(([title, body]) => (
          <li key={title} className="jk-card space-y-1 p-4"><h3 className="jk-h3">{title}</h3><p className="text-muted">{body}</p></li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-5">
        <Link href="/transparency" className="inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4">{t.tuTrustLink}</Link>
        <Link href="/docs" className="inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4">{t.tuTrustLink2}</Link>
      </p>
    </section>
  );
}

export function ChannelsExplainer({ t }: { t: Dict }) {
  return (
    <section aria-labelledby="home-channels" className="jk-card space-y-2 p-4 sm:p-6">
      <h2 id="home-channels" className="jk-h2">{t.tuChTitle}</h2>
      <p className="inline-block rounded-full bg-amber/30 px-3 py-0.5 text-sm font-semibold text-ink">{t.tuChPlanned}</p>
      <p>{t.tuChBody}</p>
      <p className="text-muted">{t.tuChNow}</p>
    </section>
  );
}

export function HomeFaq({ t }: { t: Dict }) {
  const rows = [[t.tuFaq1Q, t.tuFaq1A], [t.tuFaq2Q, t.tuFaq2A], [t.tuFaq3Q, t.tuFaq3A], [t.tuFaq4Q, t.tuFaq4A]] as const;
  return (
    <section aria-labelledby="home-faq" className="space-y-3">
      <h2 id="home-faq" className="jk-h2">{t.tuFaqTitle}</h2>
      <div className="space-y-2">
        {rows.map(([q, a]) => (
          <details key={q} className="jk-card p-4">
            <summary className="min-h-11 cursor-pointer font-semibold">{q}</summary>
            <p className="mt-2 text-muted">{a}</p>
          </details>
        ))}
      </div>
      <p>
        {SUPPORT_EMAIL
          ? <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4">{t.tuStuck}: {SUPPORT_EMAIL}</a>
          : <span className="text-muted">{t.tuStuckNoMail} <Link href="/help" className="font-medium text-civic underline underline-offset-4">{t.tuStuckHelp}</Link></span>}
      </p>
    </section>
  );
}
