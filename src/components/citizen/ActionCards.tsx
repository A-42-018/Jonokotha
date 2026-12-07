import Link from "next/link";
import type { Dict } from "@/lib/i18n";

const ART = "/illustrations/home";
const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic";

/**
 * Three ways to take part besides reporting (redesign §4.3 row 4): share an idea, ask your MP, track a report.
 * Desktop (lg+, the owner's design sheet option 1): white cards with a gradient top band that follows the rounded corners
 * (.jk-action in globals.css), the owner's scene as a full-width picture on a soft tint, then title, one line and the action:
 * a peach pill for the idea, a solid green pill for the question, and a reference-number field with a teal button for tracking.
 * Phones and tablets: compact rows, so the area status is not pushed a screen down. The track card is a plain GET form to /issue/find.
 */
export default function ActionCards({ t, trackError }: { t: Dict; trackError: boolean }) {
  const cards = [
    { key: "idea", href: "/ideas/new", accent: "jk-action-idea", disc: "bg-[#fde3da]", cta: "bg-[#fbd0c1] text-brick-dark group-hover:bg-[#f9bfa9]", title: t.homeIdeaTitle, body: t.homeIdeaBody, label: t.homeIdeaCta },
    { key: "ask", href: "/ask", accent: "jk-action-ask", disc: "bg-[#d6ecf8]", cta: "bg-civic text-white group-hover:bg-civic-dark", title: t.askTitle, body: t.rfAskBody, label: t.rfAskCta },
  ];
  // The owner's scene for each card (2752x1536 artwork, checkerboard removed, transparent): a full-width panel on desktop,
  // a small cropped square on phones. It sits on a soft tint, which stays light in the dark theme (the art is drawn for light).
  const art = (name: string, disc: string) => {
    const set = (ext: string) => [480, 800, 1200].map((w) => `${ART}/card-${name}-wide-${w}.${ext} ${w}w`).join(", ");
    const sizes = "(min-width: 120rem) 600px, (min-width: 64rem) 33vw, 64px";
    return (
      <picture className="contents">
        <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
        <img src={`${ART}/card-${name}-wide-800.webp`} srcSet={set("webp")} sizes={sizes} alt="" width={1200} height={670} loading="lazy" decoding="async" className={`size-16 shrink-0 rounded-xl object-cover lg:aspect-[1200/670] lg:h-auto lg:w-full lg:rounded-none lg:object-contain ${disc}`} />
      </picture>
    );
  };
  const shell = "jk-card jk-action overflow-hidden lg:flex lg:flex-col lg:rounded-[2rem]! lg:transition-transform lg:duration-200 lg:hover:-translate-y-1 motion-reduce:lg:transition-none motion-reduce:lg:hover:translate-y-0";
  const title = "block font-heading text-[1.1875rem] font-semibold leading-snug text-foreground lg:text-[1.5rem] lg:font-bold";
  const body = "block text-[0.9375rem] leading-snug text-ink-2 lg:mt-1.5 lg:text-[1.0625rem] lg:leading-relaxed";
  return (
    <section aria-labelledby="home-actions" className="relative z-10 mt-10 sm:mt-12 lg:mt-16 2xl:mt-20">
      {/* Section heading: gives the cards their own space after the hero, centred like the hero copy. */}
      <div className="mb-5 flex flex-col items-center text-center lg:mb-8 2xl:mb-10">
        <span aria-hidden className="mb-3 h-1 w-12 rounded-full bg-gradient-to-r from-brick via-civic to-teal" />
        <h2 id="home-actions" className="text-balance text-[1.5rem] font-bold leading-snug text-foreground sm:text-[1.75rem] lg:text-[2.25rem] 2xl:text-[2.5rem]">{t.hmActTitle}</h2>
        <p className="mt-2 max-w-2xl text-pretty text-[0.9375rem] text-ink-2 sm:text-base lg:text-lg">{t.hmActLead}</p>
      </div>
      <ul className="grid gap-3 lg:grid-cols-3 lg:gap-6 2xl:gap-8">
        {cards.map((c) => (
          <li key={c.key} className={`${shell} ${c.accent}`}>
            <Link href={c.href} className={`group flex h-full items-center gap-3 rounded-2xl p-3 lg:flex-1 lg:rounded-[2rem]! lg:flex-col lg:items-stretch lg:gap-0 lg:p-0 ${focus}`}>
              {art(c.key, c.disc)}
              <span className="min-w-0 flex-1 lg:flex lg:flex-col lg:px-7 lg:pb-7 lg:pt-5">
                <span className={title}>{c.title}</span>
                <span className={`jk-more lg:pb-6 ${body}`}>{c.body}</span>
                <span className={`jk-lift hidden min-h-12 w-fit items-center gap-2 rounded-full px-6 font-semibold transition-colors lg:mt-auto lg:inline-flex ${c.cta}`}>
                  {c.label}
                  <span aria-hidden className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover:-translate-x-1">→</span>
                </span>
              </span>
              <span aria-hidden className="text-3xl leading-none text-civic lg:hidden rtl:rotate-180">›</span>
            </Link>
          </li>
        ))}
        <li id="track" className={`${shell} jk-action-track`}>
          <div className="flex items-start gap-3 p-3 lg:flex-1 lg:flex-col lg:items-stretch lg:gap-0 lg:p-0">
            {art("track", "bg-[#d3eef0]")}
            <div className="min-w-0 flex-1 lg:flex lg:flex-col lg:px-7 lg:pb-7 lg:pt-5">
              <h3 className={title}>{t.hmTrackTitle}</h3>
              <p className={body}>{t.hmTrackBody}</p>
              <form action="/issue/find" method="get" className="mt-3 space-y-1 lg:mt-auto lg:pt-5">
                <label htmlFor="track-ref" className="block text-[0.9375rem] font-medium text-foreground lg:text-sm lg:text-ink-2">{t.refId}</label>
                <div className="flex gap-2">
                  <input
                    id="track-ref"
                    name="ref"
                    required
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder={t.hmTrackExample}
                    aria-invalid={trackError || undefined}
                    aria-describedby={trackError ? "track-err" : undefined}
                    className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-base text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-civic aria-invalid:border-danger"
                  />
                  <button type="submit" className={`jk-lift min-h-12 shrink-0 rounded-xl bg-teal-strong px-5 font-semibold text-white transition-colors hover:bg-brand-deep ${focus}`}>{t.hmTrackCta}</button>
                </div>
                {trackError && <p id="track-err" role="alert" className="text-[0.9375rem] font-medium text-danger">{t.hmTrackBad}</p>}
              </form>
            </div>
          </div>
        </li>
      </ul>
    </section>
  );
}
