import Link from "next/link";
import type { Dict } from "@/lib/i18n";
import { BanglaToday } from "@/components/ui/AccessToolbar";

const ART = "/illustrations/home";

/**
 * Home hero (redesign §4). Below xl (1280px): headline, one line, the voice-and-photo button, then the neighbours scene below the text.
 * the copy, then a picture: the vector scene below xl; from xl the whole Parliament House photo with the copy laid over its calm left half (a soft cream lift keeps the ink readable), like the reference mockups. The picture is a single
 * continuous painted sky with the sun and soft clouds across its full width; the left half is only sky and calm water (so the copy sits on it, with a
 * warm light lift baked in behind the copy so dark ink keeps 4.8:1 or better over the darkest clouds), and the Sangsad-style complex, skyline,
 * boats, bridge, village and cyclist are on the right half. The art stops 6rem above the hero bottom (the action cards lift 6rem over it).
 * Alignment: the copy uses the same gutter as the header and the sections (px-4 / sm:px-6 / lg:px-8). The band runs edge to edge up to 90rem
 * (the page cap); wider screens get a rounded panel. Server component: no client JavaScript.
 */
export default function HomeHero({ t }: { t: Dict }) {
  return (
    <section aria-labelledby="home-hero" className="relative -mx-4 -mt-6 overflow-hidden bg-cream sm:-mx-6 lg:-mx-8 xl:pb-24 min-[90rem]:mx-0 min-[90rem]:mt-0 min-[90rem]:rounded-3xl">
      <div className="jk-hero-copy space-y-4 px-4 pb-2 pt-7 sm:px-6 lg:px-8 xl:absolute xl:inset-y-0 xl:bottom-24 xl:left-0 xl:z-10 xl:flex xl:w-[40%] 2xl:w-[44%] xl:flex-col xl:justify-start xl:bg-gradient-to-r xl:from-cream/90 xl:via-cream/60 xl:to-transparent xl:pb-6 xl:pt-8 2xl:pt-12">
        <BanglaToday className="text-sm font-medium text-ink-2 xl:text-base" />
        <h1 id="home-hero" className="max-w-xl text-[1.85rem] font-bold leading-tight text-foreground sm:text-4xl 2xl:text-5xl xl:leading-[1.2]">{t.tagline}</h1>
        <p className="jk-body max-w-lg text-ink-2 xl:text-lg">{t.hmHeroSub}</p>
        <Link
          href="/report"
          className="group flex min-h-16 max-w-lg items-center gap-3 rounded-full bg-brick px-3 text-white jk-lift hover:bg-brick-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brick xl:min-h-[4.5rem]"
        >
          <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/20">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </span>
          <span className="flex-1 text-center text-[1.0625rem] font-semibold leading-snug xl:text-xl">{t.hmCta}</span>
          <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/20">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          </span>
        </Link>
        <Link href="/welcome" className="inline-flex min-h-11 items-center gap-1 text-[0.9375rem] font-medium text-civic underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
          {t.hmNewHere}<span aria-hidden className="rtl:rotate-180">›</span>
        </Link>
      </div>
      {/* Hero picture. Below xl (phones and tablets): the neighbours vector scene under the copy. From xl (1280px, desktop): the Jatiya Sangsad Bhaban photo at golden hour,
          supplied by the project team (1493x640, 7:3), shown whole at full width, never cropped or zoomed. From xl the section keeps 6rem of cream below the
          picture, which is where the action cards lift over the hero. */}
      <picture className="jk-hero-pic block">
        <source media="(min-width: 1280px)" type="image/avif" srcSet={`${ART}/hero-parliament-1200.avif 1200w, ${ART}/hero-parliament-1493.avif 1493w`} sizes="(min-width: 120rem) 1800px, (min-width: 90rem) 1376px, 100vw" />
        <source media="(min-width: 1280px)" type="image/webp" srcSet={`${ART}/hero-parliament-1200.webp 1200w, ${ART}/hero-parliament-1493.webp 1493w`} sizes="(min-width: 120rem) 1800px, (min-width: 90rem) 1376px, 100vw" />
        <source type="image/avif" srcSet={`${ART}/hero-neighbours-800.avif 800w, ${ART}/hero-neighbours-1200.avif 1200w`} sizes="(min-width: 640px) 36rem, 100vw" />
        <img
          src={`${ART}/hero-neighbours-800.webp`}
          srcSet={`${ART}/hero-neighbours-800.webp 800w, ${ART}/hero-neighbours-1200.webp 1200w`}
          sizes="(min-width: 640px) 36rem, 100vw"
          width={800}
          height={588}
          alt=""
          fetchPriority="high"
          decoding="async"
          className="jk-hero-art mx-auto block h-auto w-full max-w-xl xl:aspect-[1493/640] xl:max-w-none xl:object-cover"
        />
      </picture>
    </section>
  );
}
