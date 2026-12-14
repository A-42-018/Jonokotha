import Link from "next/link";
import type { Dict, Lang } from "@/lib/i18n";
import { fmtNum } from "@/lib/format";
import { SUPPORT_EMAIL } from "@/lib/legal";

/** WP 7: trust band (U2) and FAQ with "stuck?" (U10). Server components; every claim here is true of the build today. */
/**
 * Trust band, in the same shape as the sections around it: a plain heading and line, then one card with the three rules side by
 * side (stacked on phones) and the two links under them. Every claim here is true of the build today.
 */
export function TrustBand({ t, lang, docs = true }: { t: Dict; lang: Lang; /** false while /docs is closed, so the link is not offered. */ docs?: boolean }) {
  const rows = [[t.tuTrust1, t.tuTrust1Body], [t.tuTrust2, t.tuTrust2Body], [t.tuTrust3, t.tuTrust3Body]] as const;
  const link = "inline-flex min-h-11 items-center gap-1 font-medium text-civic underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic";
  return (
    <section aria-labelledby="home-trust" className="space-y-3 lg:space-y-4">
      <div className="space-y-1">
        <h2 id="home-trust" className="text-[1.375rem] font-semibold leading-snug text-foreground lg:text-[1.75rem]">{t.tuTrustTitle}</h2>
        <p className="text-[0.9375rem] text-muted">{t.hmTrustLead}</p>
      </div>
      <div className="jk-card lg:rounded-3xl!">
        <ol className="grid divide-y divide-line lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {rows.map(([title, body], i) => (
            <li key={title} className="flex gap-4 p-5 lg:p-7">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-civic/10 text-lg font-bold text-civic">{fmtNum(i + 1, lang)}</span>
              <span className="min-w-0 space-y-1">
                <h3 className="text-[1.0625rem] font-semibold leading-snug text-foreground lg:text-lg">{title}</h3>
                <p className="text-[0.9375rem] leading-relaxed text-ink-2">{body}</p>
              </span>
            </li>
          ))}
        </ol>
        <p className="flex flex-wrap gap-x-6 border-t border-line px-5 py-1.5 lg:px-7">
          <Link href="/transparency" className={link}>{t.tuTrustLink}<span aria-hidden className="rtl:rotate-180">→</span></Link>
          {docs && <Link href="/docs" className={link}>{t.tuTrustLink2}<span aria-hidden className="rtl:rotate-180">→</span></Link>}
        </p>
      </div>
    </section>
  );
}

/**
 * FAQ (owner's reference): a centred heading with a chat mark and a brick underline, topic chips, then one white card of
 * questions that open in place (native details, the first open). The chips filter without JavaScript: they are radio
 * buttons, and CSS with :has() hides the other topics (globals.css .jk-faq). Browsers without :has() simply show every question.
 */
export function HomeFaq({ t }: { t: Dict }) {
  const cats = [["all", t.hmFaqAll], ["privacy", t.hmFaqPrivacy], ["process", t.hmFaqProcess], ["tech", t.hmFaqTech]] as const;
  const rows = [[t.tuFaq1Q, t.tuFaq1A, "privacy"], [t.tuFaq2Q, t.tuFaq2A, "process"], [t.tuFaq3Q, t.tuFaq3A, "tech"], [t.tuFaq4Q, t.tuFaq4A, "tech"]] as const;
  return (
    <section aria-labelledby="home-faq" className="jk-faq mx-auto w-full max-w-4xl space-y-5 lg:space-y-6">
      <div className="text-center">
        <h2 id="home-faq" className="relative inline-block text-[1.75rem] font-bold leading-tight text-[#0b3d2e] lg:text-[2.25rem]">
          {t.tuFaqTitle}
          <svg aria-hidden viewBox="0 0 28 24" className="absolute -right-6 -top-3 size-7 lg:-right-7"><path d="M3 4a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H10l-4 3.5V14a3 3 0 0 1-3-3Z" fill="#7cc196" /><circle cx="8" cy="7.5" r="1.2" fill="#fff" /><circle cx="12" cy="7.5" r="1.2" fill="#fff" /><circle cx="16" cy="7.5" r="1.2" fill="#fff" /><path d="M19 13h4a2 2 0 0 1 2 2v4l3 3h-7a2 2 0 0 1-2-2Z" fill="#e0735a" /></svg>
          <svg aria-hidden viewBox="0 0 200 10" preserveAspectRatio="none" className="mt-1 block h-2.5 w-full text-brick"><path d="M3 7C60 2 140 2 197 6" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" /></svg>
        </h2>
      </div>
      <fieldset className="flex flex-wrap justify-center gap-2 sm:gap-3">
        <legend className="sr-only">{t.hmFaqPick}</legend>
        {cats.map(([key, label]) => (
          <span key={key}>
            <input type="radio" name="faq-topic" id={`faq-topic-${key}`} defaultChecked={key === "all"} className="peer sr-only" />
            <label htmlFor={`faq-topic-${key}`} className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-[#e3d9c6] bg-white px-4 text-[0.9375rem] font-medium text-ink transition-colors hover:border-civic peer-checked:border-[#0f5132] peer-checked:bg-[#0f5132] peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-civic sm:px-5 sm:text-base">{label}</label>
          </span>
        ))}
      </fieldset>
      <div className="jk-card p-2 sm:p-3 lg:rounded-[1.75rem]!">
        <div className="divide-y divide-slate-200">
          {rows.map(([q, a, cat], i) => (
            <details key={q} data-topic={cat} open={i === 0} className="group rounded-2xl transition-colors open:bg-[#e3f2e7]">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-4 py-3 text-[1.0625rem] font-semibold text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic sm:px-5 lg:text-[1.1875rem] [&::-webkit-details-marker]:hidden">
                {q}
                <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0 text-[#0f5132] transition-transform group-open:rotate-180 group-open:text-brick motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
              </summary>
              <p className="px-4 pb-4 text-pretty text-[1rem] leading-relaxed text-ink-2 sm:px-5 lg:text-[1.0625rem]">{a}</p>
            </details>
          ))}
        </div>
        <p className="border-t border-slate-200 px-4 pb-2 pt-4 text-center text-[1rem]">
          <span className="font-medium text-[#0b3d2e]">{t.hmFaqMore}</span>{" "}
          <Link href="/help" className="inline-flex min-h-11 items-center gap-1 font-medium text-brick-dark underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.hmFaqHelp}<span aria-hidden>→</span></Link>
          {SUPPORT_EMAIL && <><br /><a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4">{t.tuStuck}: {SUPPORT_EMAIL}</a></>}
        </p>
      </div>
    </section>
  );
}
