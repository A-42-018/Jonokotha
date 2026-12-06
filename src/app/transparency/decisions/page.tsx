import DecisionLog from "@/components/ideas/DecisionLog";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { dict, getLang } from "@/lib/i18n";

export const dynamic = "force-dynamic";

/** Area decision log (WP 3): reads only records the office has already published. */
export default async function Decisions() {
  const t = dict[await getLang()];
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.dlTitle}</h1>
      <p className="text-muted">{t.dlLead}</p>
      <DecisionLog constituency={(await getConstituencyId()) ?? DEMO_CONSTITUENCY.id} />
    </div>
  );
}
