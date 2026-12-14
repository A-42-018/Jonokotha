import Link from "next/link";
import EmergencyNote from "@/components/EmergencyNote";
import PlainSummary from "@/components/PlainSummary";
import ReportForm from "@/components/ReportForm";
import { getArea, getConstituencyId } from "@/lib/constituency-server";
import { messagingReady } from "@/lib/channels-api";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { FLAGS } from "@/lib/flags-more";
import { CATEGORIES, type Category } from "@/lib/categories";
import { dict, getLang } from "@/lib/i18n";
import { sessionUser } from "@/lib/supabase/server";
import { demoOn } from "@/lib/demo-mode-server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("reportCta");

/** `?category=roads` (from the home problem-type tiles) preselects that type. Unknown values are ignored. */
export default async function Report({ searchParams }: PageProps<"/report">) {
  const raw = (await searchParams).category;
  const category = typeof raw === "string" && (CATEGORIES as readonly string[]).includes(raw) ? (raw as Category) : undefined;
  const { user } = await sessionUser();   // only "signed in or not" is needed here, so the role lookup is not waited for
  // Draft first, sign in at send: a signed-out visitor can fill in the whole draft (it stays on the phone) and is asked to sign in only when sending.
  const demo = await demoOn();
  const signedIn = !!user || demo;
  const lang = await getLang();
  // Nobody is placed in the sample area without saying so: until an area is chosen the report cannot be sent.
  const chosen = await getConstituencyId();
  const area = await getArea();
  // The "report on WhatsApp" link shows only once a number really exists; otherwise it leads to "not switched on".
  const messaging = FLAGS.channels && messagingReady();
  return (
    <>
      {messaging && <p className="mb-2 text-sm"><Link href="/help/channels" className="inline-flex min-h-11 items-center text-civic underline">{dict[lang].chnNavLink}</Link></p>}
      <div className="mb-3"><PlainSummary t={dict[lang]} page="report" originalHref="/help" compact /></div>
      <ReportForm lang={lang} constituencyId={chosen ?? DEMO_CONSTITUENCY.id} areaChosen={demo || !!chosen} areaName={lang === "bn" ? area.nameBn : area.nameEn} initialCategory={category} signedIn={signedIn} aside={<EmergencyNote t={dict[lang]} pill />} />
    </>
  );
}
