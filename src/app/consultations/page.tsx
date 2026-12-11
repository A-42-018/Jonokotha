import { flagOrDemo } from "@/lib/demo-mode-server";
import { notFound } from "next/navigation";
import ConsultationsList from "@/components/consult/ConsultationsList";
import { HelpIcon } from "@/components/help/HelpParts";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { FLAGS } from "@/lib/flags";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("coTitle");

export const dynamic = "force-dynamic";

/** Release 1.1 (masterplan 7.14). With the flag off (the default) the page does not exist, so nothing links to a dead end. */
export default async function Consultations() {
  if (!(await flagOrDemo(FLAGS.consultations))) notFound();
  const t = dict[await getLang()];
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="jk-h1">{t.coTitle}</h1>
        <p className="text-muted">{t.csLead}</p>
      </div>
      <p className="jk-mint flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm">
        <HelpIcon name="shield" className="mt-0.5 size-5" />
        <span>{t.csScope} {t.b4VotePrivate}</span>
      </p>
      <ConsultationsList constituency={(await getConstituencyId()) ?? DEMO_CONSTITUENCY.id} />
    </div>
  );
}
