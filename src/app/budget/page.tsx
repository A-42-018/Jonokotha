import { notFound } from "next/navigation";
import { HelpIcon } from "@/components/help/HelpParts";
import BudgetPublic from "@/components/r2/BudgetPublic";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { R2 } from "@/lib/flags-r2";
import { dict, getLang } from "@/lib/i18n";
import { datasetUrl } from "@/lib/r2-api";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("r2BgTitle");

export const dynamic = "force-dynamic";

/** Budget and expenditure (F8.1, Release 2). With the flag off the page does not exist. */
export default async function Budget({ searchParams }: PageProps<"/budget">) {
  if (!R2.budget) notFound();
  const t = dict[await getLang()];
  const sp = await searchParams;
  const project = typeof sp.project === "string" ? sp.project : undefined;
  const constituency = (await getConstituencyId()) ?? DEMO_CONSTITUENCY.id;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="jk-h1">{t.r2BgTitle}</h1>
          <p className="text-muted">{t.r2BgLead}</p>
        </div>
        {/* The same file the open-data page offers, so it shows only when that page is switched on. */}
        {R2.openData && !project && (
          <a href={datasetUrl("budget-entries", "csv", constituency)} download className={cx(buttonClass({ variant: "secondary" }), "w-full !rounded-full sm:w-auto")}>
            <HelpIcon name="download" />
            {t.bgrCsv}
          </a>
        )}
      </div>
      <BudgetPublic constituency={constituency} project={project} />
    </div>
  );
}
