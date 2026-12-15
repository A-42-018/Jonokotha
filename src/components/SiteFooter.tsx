import Link from "next/link";
import type { Dict } from "@/lib/i18n";
import { FOOTER_RINGS } from "./footerRings";
import SceneBand from "./ui/SceneBand";

const LINK = "inline-flex min-h-11 min-w-11 items-center rounded text-white/85 underline-offset-4 transition-colors hover:text-white hover:underline hover:decoration-amber focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const HEAD = "mb-2 text-sm font-bold tracking-wide text-amber";
const SMALL = "inline-flex min-h-11 items-center gap-1.5 rounded text-white/80 underline-offset-4 hover:text-white hover:underline hover:decoration-amber focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
/** The public repository of the project. */
const REPO_URL = "https://github.com/A-42-018/Jonokotha";

/**
 * Footer on every page (F5.17): the owner's river panorama (SceneBand) standing on a full-width deep green panel, a brand block, three link columns and one
 * notice card. It keeps the two things a visitor must never get wrong: this is not an emergency service and not an official government channel.
 */
export default function SiteFooter({ t }: { t: Dict }) {
  const groups: { head: string; links: { href: string; label: string }[] }[] = [
    {
      head: t.footColExplore,
      links: [
        { href: "/area", label: t.navArea },
        { href: "/projects", label: t.navProjects },
        { href: "/ideas", label: t.navIdeas },
        { href: "/polls", label: t.navPolls },
        { href: "/results", label: t.footResults },
      ],
    },
    {
      head: t.footColAct,
      links: [
        { href: "/report", label: t.reportCta },
        { href: "/ask", label: t.navAskMp },
        { href: "/mp", label: t.navFindMp },
        { href: "/for-offices", label: t.footForOffices },
        { href: "/pricing", label: t.footPricing },
      ],
    },
    {
      head: t.footColTrust,
      links: [
        { href: "/about", label: t.footAbout },
        { href: "/funding", label: t.footFunding },
        { href: "/donate", label: t.footDonate },
        { href: "/privacy", label: t.footPrivacy },
        { href: "/terms", label: t.navTerms },
      ],
    },
    {
      head: t.footColHelp,
      links: [
        { href: "/help", label: t.footHelp },
        { href: "/accessibility", label: t.hvFootA11y },
        { href: "/help#emergency", label: t.hvFootEmergency },
        { href: "/settings", label: t.stTitle },
      ],
    },
  ];
  return (
    <>
      <SceneBand />
      <footer className="relative overflow-hidden border-t-2 border-amber/60 bg-brand-deep text-white print:hidden">
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full text-amber" viewBox="0 0 1440 360" preserveAspectRatio="xMidYMid slice" fill="none">
          <path d={FOOTER_RINGS} stroke="currentColor" strokeOpacity="0.1" />
        </svg>
        <div className="relative mx-auto max-w-[90rem] 2xl:max-w-[120rem] px-4 pb-6 pt-10 sm:px-6 lg:px-8">
          <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,1fr))]">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/jonokotha-scene.svg" alt="" width={980} height={430} loading="lazy" decoding="async" className="h-12 w-auto" />
                <p className="font-heading text-2xl font-semibold text-amber">{t.appName}</p>
              </div>
              <p className="max-w-sm text-[0.9375rem] leading-relaxed text-white/85">{t.tagline}</p>
              <div className="flex flex-wrap items-center gap-2">
              <a
                href="tel:999"
                className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-amber/50 bg-black/20 px-4 py-2 text-[0.9375rem] font-semibold text-white hover:bg-black/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0 text-amber" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>
                <strong>{t.footEmergencyHead}</strong>
              </a>
              {/* Donate stands out here as well as in the Trust column: a small pill, not a banner. */}
              <Link
                href="/donate"
                className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-amber px-4 py-2 text-[0.9375rem] font-semibold text-brand-deep hover:bg-amber/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>
                {t.footDonate}
              </Link>
              </div>
            </div>
            <nav aria-label={t.footNav} className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4 lg:col-span-4">
              {groups.map((g) => (
                <div key={g.head}>
                  <p className={HEAD}>{g.head}</p>
                  <ul className="flex flex-col">
                    {g.links.map((l) => (
                      <li key={l.href}><Link href={l.href} className={LINK}>{l.label}</Link></li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
          <div className="mt-10 grid gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-4 text-[0.9375rem] leading-relaxed text-white/90 sm:grid-cols-2 sm:gap-6 sm:p-5">
            <p>{t.footEmergencyNote}</p>
            <p><strong className="text-white">{t.footOfficialHead}</strong> {t.footOfficialNote}</p>
          </div>
        </div>
        <div className="relative border-t border-amber/25 bg-black/20">
          <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 text-sm text-white/70 sm:px-6 lg:px-8 2xl:max-w-[120rem]">
            <p className="py-1">{t.footCopy}</p>
            {/* The project's docs (written in English, for judges and investors) and its public source code. Kept on the left, next to the line above:
                the floating helper and voice buttons sit at the bottom right. */}
            <nav aria-label={t.footLinksNav} className="flex flex-wrap items-center gap-x-5">
              <Link href="/docs" className={SMALL}>{t.footDocs}</Link>
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={SMALL}>
                <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.6 1 1.6 1 .9 1.6 2.4 1.1 2.9.8.1-.7.4-1.1.6-1.4-2.2-.2-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7 3.6 3.6 0 0 1 .1-2.7s.8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7a3.9 3.9 0 0 1 1 2.7c0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2Z" /></svg>
                {t.footSource}<span className="sr-only"> ({t.shNewTab})</span>
              </a>
            </nav>
          </div>
        </div>
      </footer>
    </>
  );
}
