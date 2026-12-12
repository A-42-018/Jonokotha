import Link from "next/link";
import EmergencyNote from "@/components/EmergencyNote";
import PlainSummary from "@/components/PlainSummary";
import ReportForm from "@/components/ReportForm";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { FLAGS } from "@/lib/flags-more";
import { CATEGORIES, type Category } from "@/lib/categories";
import { dict, getLang } from "@/lib/i18n";
import { currentUser } from "@/lib/supabase/server";
import { demoOn } from "@/lib/demo-mode-server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("reportCta");

/** `?category=roads` (from the home problem-type tiles) preselects that type. Unknown values are ignored. */
export default async function Report({ searchParams }: PageProps<"/report">) {
  const raw = (await searchParams).category;
  const category = typeof raw === "string" && (CATEGORIES as readonly string[]).includes(raw) ? (raw as Category) : undefined;
  const { user } = await currentUser();
  // Draft first, sign in at send: a signed-out visitor can fill in the whole draft (it stays on the phone) and is asked to sign in only when sending.
  const signedIn = !!user || (await demoOn());
  const lang = await getLang();
  return (
    <>
      {FLAGS.channels && <p className="mb-2 text-sm"><Link href="/help/channels" className="inline-flex min-h-11 items-center text-civic underline">{dict[lang].chnNavLink}</Link></p>}
      <div className="mb-3"><PlainSummary t={dict[lang]} page="report" originalHref="/help" compact /></div>
      <ReportForm lang={lang} constituencyId={(await getConstituencyId()) ?? DEMO_CONSTITUENCY.id} initialCategory={category} signedIn={signedIn} aside={<EmergencyNote t={dict[lang]} pill />} />
    </>
  );
}
