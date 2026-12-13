import Link from "next/link";
import AreaAlerts from "@/components/channels/AreaAlerts";
import DisasterBanner from "@/components/citizen/DisasterBanner";
import NoticeStrip from "@/components/notices/NoticeStrip";
import ExploreView from "@/components/explore/ExploreView";
import Card from "@/components/ui/Card";
import { getArea, getConstituencyId } from "@/lib/constituency-server";
import { loadDisasterMode, type DisasterMode } from "@/lib/disaster";
import { dict, getLang } from "@/lib/i18n";
import { FLAGS as NOTICE_FLAGS } from "@/lib/flags";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { FLAGS } from "@/lib/flags-more";
import { FLAGS_NT } from "@/lib/flags-nt";
import { currentUser } from "@/lib/supabase/server";
import { demoOn } from "@/lib/demo-mode-server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("navArea");

export const dynamic = "force-dynamic";

/** Explore issues: public reports from GET /api/v1/issues (approximate map positions, "me too" counts). Area alerts (Release 1.1) show above when switched on. */
export default async function Area() {
  const constituency = (await getConstituencyId()) ?? DEMO_CONSTITUENCY.id;
  const [area, lang] = await Promise.all([getArea(), getLang()]);
  let signedIn = false;
  let disaster: DisasterMode | null = null;
  const demo = await demoOn();
  try {
    const { sb, user } = await currentUser();
    signedIn = !!user || demo;
    disaster = await loadDisasterMode(sb, constituency);
  } catch { /* signed out */ }
  return (
    <div className="space-y-4">
      <NoticeStrip t={dict[lang]} lang={lang} constituency={constituency} />
      {disaster && <DisasterBanner t={dict[lang]} lang={lang} mode={disaster} />}
      {FLAGS.channels && <AreaAlerts constituency={constituency} />}
      {(NOTICE_FLAGS.notices || FLAGS_NT.homeNotices || demo) && (
        <Card title={dict[lang].ntcAreaTitle}>
          <p>{dict[lang].ntcAreaIntro}</p>
          <p><Link href={`/notices/area/${constituency}`} className="inline-flex min-h-11 items-center text-civic underline">{dict[lang].ntcAreaOpen}</Link></p>
        </Card>
      )}
      <ExploreView constituency={constituency} signedIn={signedIn} areaName={lang === "bn" ? area.nameBn : area.nameEn} />
    </div>
  );
}
