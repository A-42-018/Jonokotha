import Link from "next/link";
import type { Dict, Lang } from "@/lib/i18n";
import { fmtNum } from "@/lib/format";
import { SUPPORT_EMAIL } from "@/lib/legal";

/** WP 7: trust band (U2), channels explainer (U6) and FAQ with "stuck?" (U10). Server components; every claim here is true of the build today. */
/**
 * Trust band (owner's reference): a deep green panel with the heading, one line and two pill links, beside one white card with the
 * three rules as numbered rows. Phones stack the two. Every claim here is true of the build today.
 */
export function TrustBand({ t, lang }: { t: Dict; lang: Lang }) {
  const rows = [[t.tuTrust1, t.tuTrust1Body, "bg-brick"], [t.tuTrust2, t.tuTrust2Body, "bg-[#2f7d5b]"], [t.tuTrust3, t.tuTrust3Body, "bg-brick"]] as const;
  const pill = "group inline-flex min-h-12 w-fit items-center gap-2 rounded-full bg-white/90 px-5 font-semibold text-[#0b3d2e] shadow-[0_0_0_4px_rgb(255_255_255/0.12)] transition-colors hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white";
  const arrow = <span aria-hidden className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none">↗</span>;
  return (
    <section aria-labelledby="home-trust" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-8">
      <div className="jk-trust-panel flex flex-col justify-center gap-4 rounded-3xl bg-[#0f5132] p-6 text-white sm:p-8 lg:p-10 2xl:p-12">
        <h2 id="home-trust" className="text-balance text-[1.75rem] font-bold leading-tight text-white sm:text-[2rem] lg:text-[2.5rem] 2xl:text-[2.875rem]">{t.tuTrustTitle}</h2>
        <p className="max-w-md text-pretty text-[1rem] leading-relaxed text-white/90 lg:text-lg">{t.hmTrustLead}</p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:flex-col">
          <Link href="/transparency" className={pill}>{t.tuTrustLink}{arrow}</Link>
          <Link href="/docs" className={pill}>{t.tuTrustLink2}{arrow}</Link>
        </div>
      </div>
      <ol className="jk-card flex flex-col divide-y divide-slate-200 overflow-hidden lg:rounded-3xl!">
        {rows.map(([title, body, tone], i) => (
          <li key={title} className="flex flex-1 items-center gap-4 p-5 sm:gap-5 sm:p-6 lg:px-8 lg:py-7">
            <span aria-hidden className={`flex size-12 shrink-0 items-center justify-center rounded-full text-xl font-bold text-white ring-4 ring-black/5 lg:size-14 lg:text-2xl ${tone}`}>{fmtNum(i + 1, lang)}</span>
            <span className="min-w-0 space-y-1">
              <h3 className="text-[1.1875rem] font-bold leading-snug text-foreground lg:text-[1.375rem]">{title}</h3>
              <p className="text-[0.9375rem] leading-relaxed text-ink-2 lg:text-[1.0625rem]">{body}</p>
            </span>
          </li>
        ))}
      </ol>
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
