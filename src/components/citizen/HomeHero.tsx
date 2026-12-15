import Link from "next/link";
import type { Dict } from "@/lib/i18n";
import type { Category } from "@/lib/categories";
import { BanglaToday } from "@/components/ui/AccessToolbar";
import NavDemoSwitch from "@/components/ui/NavDemoSwitch";

const ART = "/illustrations/home";
/** Five everyday problem types shown as chips under the bar. A fixed pick, not a ranking: the label says "common", never "popular". */
const COMMON: Category[] = ["roads", "drainage", "water", "electricity", "waste"];
const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic";

/**
 * Home hero: centred copy (date, headline, one line), a search-style report bar, common problem chips, then the illustrated
 * city-and-village scene (Ahsan Manzil, Sangsad Bhaban, Shaheed Minar, the lake, a rickshaw, the bazar) across the full width.
 * The scene is the project team's own artwork, rasterised with a transparent sky so it sits on the light, dark and high-contrast
 * backgrounds alike (2688x728 master, 3.69:1). Phones crop it to its middle at a fixed height so the people stay a readable size.
 * The report bar is one link to /report (no fake text field): the prompt, the area and the "Report" pill are its label.
 * Server component; its only client part is the small demo switch beside the date on phones.
 */
export default function HomeHero({ t, areaName }: { t: Dict; areaName: string }) {
  return (
    <section aria-labelledby="home-hero" className="jk-hero relative -mx-4 -mt-6 overflow-hidden sm:-mx-6 lg:-mx-8 min-[90rem]:mx-0 min-[90rem]:mt-0 min-[90rem]:rounded-3xl">
      <div className="relative z-10 mx-auto flex max-w-3xl lg:max-w-5xl flex-col items-center px-4 pt-8 text-center sm:px-6 sm:pt-12 lg:pt-16 2xl:max-w-6xl 2xl:pt-20">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <BanglaToday className="rounded-full border border-civic/20 bg-white/70 px-3 py-1 text-sm font-medium text-ink-2 xl:text-base" />
          {/* Phones only: the header has no room for the demo switch, so it sits beside the date (the header has it from 640px). */}
          <NavDemoSwitch variant="hero" className="sm:hidden" />
        </div>
        <h1 id="home-hero" className="mt-4 text-balance text-[1.6rem] font-bold leading-tight text-foreground sm:text-4xl lg:text-5xl lg:leading-[1.15] 2xl:text-6xl">
          {/* On wide screens the headline is two lines, broken after its comma. */}
          {t.tagline.split(/(?<=,) /).map((part) => <span key={part} className="lg:block">{part} </span>)}
        </h1>
        <p className="jk-body mt-3 max-w-xl text-pretty text-ink-2 lg:text-xl 2xl:max-w-2xl">{t.hmHeroSub}</p>

        <Link
          href="/report"
          className={`jk-lift jk-glow group mt-6 flex min-h-16 w-full max-w-2xl lg:max-w-3xl items-center gap-2 rounded-full border border-line bg-white p-2 ps-2.5 text-start transition-colors hover:border-civic/50 sm:gap-3 lg:mt-8 2xl:max-w-4xl 2xl:min-h-[4.5rem] ${focus}`}
        >
          <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-civic/10 text-civic">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </span>
          <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-ink-2 sm:text-base lg:text-lg">{t.hsBar}</span>
          <span className="hidden shrink-0 items-center gap-1.5 border-s border-line ps-3 pe-1 text-[0.9375rem] font-medium text-foreground md:flex">
            <svg aria-hidden viewBox="0 0 24 24" className="size-5 text-brick" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
            <span className="sr-only">{t.hsAreaSr} </span>
            <span className="max-w-44 truncate">{areaName}</span>
          </span>
          <span className="jk-cta inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-brick px-4 font-semibold text-white transition-colors group-hover:bg-brick-dark sm:px-5 2xl:min-h-14 2xl:px-6 2xl:text-lg">
            {t.hsBarGo}
            <span aria-hidden className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180">→</span>
          </span>
        </Link>

        <nav aria-label={t.hsCommonAria} className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5">
          <span className="text-sm text-ink-2">{t.hsCommon}</span>
          <ul className="contents">
            {COMMON.map((c) => (
              <li key={c}>
                <Link href={`/report?category=${c}`} className={`jk-hero-chip inline-flex min-h-11 items-center rounded-full bg-civic/10 px-3.5 text-sm font-medium text-civic transition-colors hover:bg-civic/20 ${focus}`}>
                  {t.cats[c]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/welcome" className={`mt-1 inline-flex min-h-11 items-center gap-1 text-[0.9375rem] font-medium text-civic underline underline-offset-4 ${focus}`}>
          {t.hmNewHere}<span aria-hidden className="rtl:rotate-180">›</span>
        </Link>
      </div>

      {/* The scene's transparent sky lets it slide a little under the copy on wider screens. */}
      <picture className="block md:-mt-4 lg:-mt-16 2xl:-mt-24">
        <source type="image/avif" srcSet={`${ART}/hero-scene-800.avif 800w, ${ART}/hero-scene-1344.avif 1344w, ${ART}/hero-scene-2016.avif 2016w, ${ART}/hero-scene-2688.avif 2688w`} sizes="(min-width: 120rem) 1920px, 100vw" />
        <img
          src={`${ART}/hero-scene-1344.webp`}
          srcSet={`${ART}/hero-scene-800.webp 800w, ${ART}/hero-scene-1344.webp 1344w, ${ART}/hero-scene-2016.webp 2016w, ${ART}/hero-scene-2688.webp 2688w`}
          sizes="(min-width: 120rem) 1920px, 100vw"
          width={2688}
          height={728}
          alt=""
          fetchPriority="high"
          decoding="async"
          className="jk-hero-scene block h-40 w-full object-cover object-[50%_100%] md:h-auto"
        />
      </picture>
    </section>
  );
}
