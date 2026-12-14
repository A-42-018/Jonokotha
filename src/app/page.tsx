import Link from "next/link";
import AreaNews from "@/components/citizen/AreaNews";
import FollowedFeed from "@/components/citizen/FollowedFeedLazy";
import ActionCards from "@/components/citizen/ActionCards";
import DisasterBanner from "@/components/citizen/DisasterBanner";
import NoticeStrip from "@/components/notices/NoticeStrip";
import CategoryGrid from "@/components/citizen/CategoryGrid";
import HomeFilm from "@/components/citizen/HomeFilm";
import HomeHero from "@/components/citizen/HomeHero";
import BeforeAfter from "@/components/citizen/BeforeAfterLazy";
import HowItWorks from "@/components/citizen/HowItWorks";
import VisionCard from "@/components/vision/VisionCard";
import { HomeFaq, TrustBand } from "@/components/citizen/TrustBlocks";
import { AreaRepCard, ExploreLinks, HomeSnapshot, PopularIdeas, SolvedCounter } from "@/components/citizen/HomeBlocks";
import { getArea, getConstituencyId } from "@/lib/constituency-server";
import { demoHome } from "@/lib/demo/home";
import { demoOn } from "@/lib/demo-mode-server";
import { loadDisasterMode, type DisasterMode } from "@/lib/disaster";
import { docsLinkOpen } from "@/lib/docs/view";
import { dict, getLang } from "@/lib/i18n";
import { nowMs } from "@/lib/explore";
import { loadAreaRep, loadPopularIdeas, loadSnapshot, type HomeRep, type HomeIdea, type Loaded, type Snapshot } from "@/lib/home-data";
import { loadSolvedCount } from "@/lib/results";
import { listAreaCases } from "@/lib/store";
import { currentUser, sessionUser } from "@/lib/supabase/server";
import type { CaseRecord } from "@/lib/types";

/**
 * Home (docs/HOMEPAGE_REDESIGN_PLAN.md §4): hero with the voice-and-photo report button, three ways to take part, the area at a
 * glance, the all-time problems-solved counter, problem types, how it works, then news, ideas and the representative. Server components only (first-load JS budget).
 */
export default async function Home({ searchParams }: PageProps<"/">) {
  const lang = await getLang();
  const t = dict[lang];
  const demo = await demoOn();
  const trackError = (await searchParams).track === "invalid";

  let cases: CaseRecord[] = [];
  let failed = false;
  let isStaff = false;
  let signedIn = false;
  let snap: Loaded<Snapshot> = { ok: false };
  let ideas: Loaded<HomeIdea[]> = { ok: false };
  let rep: Loaded<HomeRep | null> = { ok: false };
  let solved: Loaded<number> = { ok: false };
  let disaster: DisasterMode | null = null;
  let docsOpen = true;
  // Who is signed in and which area is chosen are asked together (and the layout asks the same two questions, answered once per request).
  // The queries below only need to know whether somebody is signed in (row-level security filters the rest), so they do not wait for the
  // role lookup; that runs beside them, for the one link only staff see.
  const [area, session] = await Promise.all([getArea(), demo ? null : sessionUser().catch(() => null)]);
  const staffLookup = demo || !session?.user ? null : currentUser().then((c) => c.isStaff, () => false);
  const areaName = lang === "bn" ? area.nameBn : area.nameEn;
  if (demo) {
    const d = demoHome(lang);
    cases = d.cases;
    snap = { ok: true, data: d.snapshot };
    ideas = { ok: true, data: d.ideas };
    rep = { ok: true, data: d.rep };
    solved = { ok: true, data: d.solved };
  } else try {
    if (!session) throw new Error("no session lookup");
    const { sb, user } = session;
    signedIn = !!user;
    // One round of database calls for the whole page. The newest cases are only for the signed-out news block (a signed-in person gets their own feed).
    [cases, snap, ideas, rep, solved, disaster, docsOpen] = await Promise.all([
      user ? Promise.resolve([] as CaseRecord[]) : listAreaCases(sb, area.id, 5), loadSnapshot(sb, area.id), loadPopularIdeas(sb, area.id), loadAreaRep(sb, area.id), loadSolvedCount(sb), loadDisasterMode(sb, area.id), docsLinkOpen(sb).catch(() => false),
    ]);
    isStaff = (await staffLookup) ?? false;
  } catch {
    failed = true;
  }

  return (
    <div className="space-y-10 lg:space-y-14">
      <NoticeStrip t={t} lang={lang} constituency={(await getConstituencyId()) ?? area.id} />
      {disaster && <DisasterBanner t={t} lang={lang} mode={disaster} />}
      <HomeHero t={t} areaName={areaName} />
      {/* The area at a glance comes straight after the hero, then the three other ways to take part (owner's order). */}
      <HomeSnapshot t={t} lang={lang} snap={snap} areaName={areaName} />
      <ActionCards t={t} trackError={trackError} />
      <section aria-labelledby="home-film" className="space-y-3 lg:space-y-4">
        <div className="space-y-1">
          <h2 id="home-film" className="text-[1.375rem] font-semibold leading-snug text-foreground lg:text-[1.75rem]">{t.hmFilmTitle}</h2>
          <p className="text-[0.9375rem] text-muted">{t.hmFilmLead}</p>
        </div>
        <div className="jk-card overflow-hidden lg:grid lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
          <HomeFilm label={t.hmFilmPlay} title={t.hmFilmName} />
          <div className="flex flex-col justify-center gap-3 p-5 lg:gap-4 lg:p-7">
            <p className="font-heading text-[1.25rem] font-bold leading-snug text-foreground lg:text-[1.625rem]">{t.hmFilmPanel}</p>
            <ul className="space-y-2 text-[1.0625rem] leading-relaxed text-ink-2 lg:text-lg">
              {[t.hmFilm1, t.hmFilm2, t.hmFilm3].map((x) => (
                <li key={x} className="flex gap-3"><span aria-hidden className="font-bold text-civic">✓</span>{x}</li>
              ))}
            </ul>
            <p className="border-t border-line pt-3 text-sm text-muted">{t.hmFilmNote}</p>
          </div>
        </div>
      </section>
      <SolvedCounter t={t} lang={lang} solved={solved} />
      <CategoryGrid t={t} />
      <HowItWorks t={t} lang={lang} />
      <section aria-labelledby="home-compare" className="space-y-3 lg:space-y-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 id="home-compare" className="text-[1.375rem] font-semibold leading-snug text-foreground lg:text-[1.75rem]">{t.baTitle}</h2>
          </div>
          <p className="text-[0.9375rem] text-muted">{t.baLead}</p>
        </div>
        {/* The slider and a side panel in one card (owner's design sheet, option 2). The panel calls the pictures an example, never a real case. */}
        <div className="jk-card jk-ba-wrap overflow-hidden lg:grid lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
          <BeforeAfter lang={lang} labels={{ before: t.baBefore, after: t.baAfter, group: t.baGroup, slider: t.baSlider, value: t.baValue }} />
          <div className="flex flex-col">
            <div className="flex flex-1 flex-col justify-center gap-3 p-5 lg:gap-4 lg:p-7">
              <p className="font-heading text-[1.25rem] font-bold leading-snug text-foreground lg:text-[1.625rem] 2xl:text-[1.875rem]">{t.baPanelTitle}</p>
              <p className="text-[1.0625rem] leading-relaxed text-ink-2 lg:text-lg">{t.baPanelLead}</p>
              <p className="border-t border-line pt-3 text-sm text-muted">{t.baCaption}</p>
            </div>
            <Link href="/report" className="group flex min-h-16 items-center justify-between gap-3 bg-brick px-5 py-4 text-[1.0625rem] font-semibold text-white transition-colors hover:bg-brick-dark focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-white lg:min-h-24 lg:px-7 lg:text-xl">
              {t.baPanelCta}<span aria-hidden className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none rtl:rotate-180">→</span>
            </Link>
          </div>
        </div>
      </section>
      <VisionCard lang={lang} />
      <TrustBand t={t} lang={lang} docs={docsOpen} />
      {signedIn ? <FollowedFeed signedIn /> : <AreaNews t={t} lang={lang} cases={cases} failed={failed} now={nowMs()} />}
      {/* The representative (wide) beside the explore links (owner's reference), then the area's popular ideas. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <AreaRepCard t={t} lang={lang} rep={rep} areaName={areaName} />
        <div className="space-y-3">
          <ExploreLinks t={t} />
          {isStaff && <Link href="/office" className="inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4">{t.officeCta}</Link>}
        </div>
      </div>
      <PopularIdeas t={t} lang={lang} ideas={ideas} />
      <HomeFaq t={t} />
    </div>
  );
}
