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
      <div className="jk-trust-panel jk-elev flex flex-col justify-center gap-4 rounded-3xl bg-[#0f5132] p-6 text-white sm:p-8 lg:p-10 2xl:p-12">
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

/**
 * Channels card (owner's reference): a pale green card with a chat icon, a "planned" chip, the heading and one line. The reference
 * shows a phone-number field; there is no service behind one, so the same row honestly sends people to the report form today.
 */
export function ChannelsExplainer({ t }: { t: Dict }) {
  return (
    <section aria-labelledby="home-channels" className="jk-channels jk-elev flex flex-col gap-4 rounded-3xl bg-[#e3efe6] p-5 sm:p-6 lg:gap-5 lg:rounded-[1.75rem] lg:p-8">
      <div className="flex items-start justify-between gap-3">
        <span aria-hidden className="relative block h-14 w-16 shrink-0 text-[#2f7d5b]">
          <svg viewBox="0 0 64 56" className="size-full" fill="none"><path d="M6 8a6 6 0 0 1 6-6h22a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H18l-8 7v-7.4A6 6 0 0 1 6 22Z" fill="currentColor" /><path d="M14 12h18M14 18h12" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /><circle cx="46" cy="38" r="14" fill="#25a04a" /><path d="M36.5 50.5 38 45" stroke="#25a04a" strokeWidth="5" strokeLinecap="round" /><path d="M41 33.5c0 5 4.5 9.5 9.5 9.5l1.5-2.5-3-1.5-1.5 1.5c-1.8-.8-3.2-2.2-4-4l1.5-1.5-1.5-3Z" fill="#fff" /></svg>
        </span>
        <p className="rounded-full bg-[#fbe3b4] px-3 py-1 text-[0.875rem] font-semibold text-[#7a4b07]">{t.tuChPlanned}</p>
      </div>
      <h2 id="home-channels" className="text-balance text-[1.625rem] font-bold leading-tight text-[#0b3d2e] lg:text-[2.25rem]">{t.tuChTitle}</h2>
      <p className="max-w-md text-pretty text-[1.0625rem] leading-relaxed text-ink-2 lg:text-lg">{t.tuChBody}</p>
      <div className="mt-auto flex flex-col gap-2 rounded-2xl border border-[#cfded3] bg-white p-1.5 sm:flex-row sm:items-center">
        <p className="flex-1 px-3 py-2 text-[1rem] text-ink-2">{t.tuChNow}</p>
        <Link href="/report" className="jk-cta jk-cta-green inline-flex min-h-12 items-center justify-center rounded-xl bg-[#1d5e3f] px-5 font-semibold text-white transition-colors hover:bg-[#164a31] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1d5e3f]">{t.hmChGo}</Link>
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
