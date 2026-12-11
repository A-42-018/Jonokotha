import Link from "next/link";
import DecisionLog from "@/components/ideas/DecisionLog";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("dlTitle");

export const dynamic = "force-dynamic";

/** Area decision log (WP 3): reads only records the office has already published. */
export default async function Decisions() {
  const t = dict[await getLang()];
  return (
    <div className="space-y-4">
      <Link href="/transparency" className="inline-flex min-h-11 items-center text-civic underline">← {t.b5DlBack}</Link>
      <div className="space-y-1">
        <h1 className="jk-h1">{t.dlTitle}</h1>
        <p className="text-muted">{t.dlLead}</p>
      </div>
      <DecisionLog constituency={(await getConstituencyId()) ?? DEMO_CONSTITUENCY.id} />
    </div>
  );
}
