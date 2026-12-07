import Link from "next/link";
import AreaNews from "@/components/citizen/AreaNews";
import FollowedFeed from "@/components/citizen/FollowedFeedLazy";
import ActionCards from "@/components/citizen/ActionCards";
import CategoryGrid from "@/components/citizen/CategoryGrid";
import HomeHero from "@/components/citizen/HomeHero";
import BeforeAfter from "@/components/citizen/BeforeAfterLazy";
import HowItWorks from "@/components/citizen/HowItWorks";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import { ChannelsExplainer, HomeFaq, TrustBand } from "@/components/citizen/TrustBlocks";
import { AreaRepCard, ExploreLinks, HomeSnapshot, PopularIdeas } from "@/components/citizen/HomeBlocks";
import { getArea } from "@/lib/constituency-server";
import { dict, getLang } from "@/lib/i18n";
import { nowMs } from "@/lib/explore";
import { loadAreaRep, loadPopularIdeas, loadSnapshot, type HomeRep, type HomeIdea, type Loaded, type Snapshot } from "@/lib/home-data";
import { listCases } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import type { CaseRecord } from "@/lib/types";

/**
 * Home (docs/HOMEPAGE_REDESIGN_PLAN.md §4): hero with the voice-and-photo report button, three ways to take part, the area at a
 * glance, problem types, how it works, then news, ideas and the representative. Server components only (first-load JS budget).
 */
export default async function Home({ searchParams }: PageProps<"/">) {
  const lang = await getLang();
  const t = dict[lang];
  const area = await getArea();
  const areaName = lang === "bn" ? area.nameBn : area.nameEn;
  const trackError = (await searchParams).track === "invalid";

  let cases: CaseRecord[] = [];
  let failed = false;
  let isStaff = false;
  let signedIn = false;
  let snap: Loaded<Snapshot> = { ok: false };
  let ideas: Loaded<HomeIdea[]> = { ok: false };
  let rep: Loaded<HomeRep | null> = { ok: false };
  try {
    const { sb, user, isStaff: staff } = await currentUser();
    isStaff = staff;
    signedIn = !!user;
    cases = (await listCases(sb)).filter((c) => c.constituencyId === area.id).slice(0, 5);
    [snap, ideas, rep] = await Promise.all([loadSnapshot(sb, area.id), loadPopularIdeas(sb, area.id), loadAreaRep(sb, area.id)]);
  } catch {
    failed = true;
  }

  return (
    <div className="space-y-10 lg:space-y-14">
      <HomeHero t={t} areaName={areaName} />
      {/* The area at a glance comes straight after the hero, then the three other ways to take part (owner's order). */}
      <HomeSnapshot t={t} lang={lang} snap={snap} areaName={areaName} sample={area.sample} />
      <ActionCards t={t} trackError={trackError} />
      <CategoryGrid t={t} />
      <HowItWorks t={t} lang={lang} />
      <section aria-labelledby="home-compare" className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="home-compare" className="jk-h2">{t.baTitle}</h2>
          <CapabilityLabel status="sample" />
        </div>
        <p className="text-muted">{t.baLead}</p>
        <BeforeAfter lang={lang} labels={{ before: t.baBefore, after: t.baAfter, group: t.baGroup, slider: t.baSlider, value: t.baValue }} />
        <p className="text-sm text-muted">{t.baCaption}</p>
        <Link href="/report" className="inline-flex min-h-11 items-center rounded-full bg-brick px-5 font-semibold text-white jk-lift hover:bg-brick-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brick">{t.hmCta}</Link>
      </section>
      <TrustBand t={t} />
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-10">
          {signedIn ? <FollowedFeed signedIn /> : <AreaNews t={t} lang={lang} cases={cases} failed={failed} now={nowMs()} />}
          <PopularIdeas t={t} lang={lang} ideas={ideas} />
        </div>
        <div className="space-y-8">
          <AreaRepCard t={t} lang={lang} rep={rep} areaName={areaName} />
          <ExploreLinks t={t} />
          {isStaff && <Link href="/office" className="inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4">{t.officeCta}</Link>}
        </div>
      </div>
      <ChannelsExplainer t={t} />
      <HomeFaq t={t} />
    </div>
  );
}
