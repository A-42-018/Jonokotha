import Link from "next/link";
import { HelpIcon } from "@/components/help/HelpParts";
import ProjectsList from "@/components/projects/ProjectsList";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { R2 } from "@/lib/flags-r2";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("pjTitle");

export const dynamic = "force-dynamic";

/** Project tracker for the chosen area, from GET /api/v1/projects. */
export default async function Projects() {
  const t = dict[await getLang()];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="jk-h1">{t.pjTitle}</h1>
          <p className="text-muted">{t.pjLead}</p>
        </div>
        {R2.budget && <Link href="/budget" className={cx(buttonClass({ variant: "secondary" }), "w-full !rounded-full sm:w-auto")}>{t.pjrBudget}</Link>}
      </div>
      <p className="jk-amber-soft jk-solid flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm">
        <HelpIcon name="question" className="mt-0.5 size-5" />
        <span><strong>{t.pjrHowTitle}</strong> {t.pjrHowBody}</span>
      </p>
      <ProjectsList constituency={(await getConstituencyId()) ?? DEMO_CONSTITUENCY.id} />
    </div>
  );
}
