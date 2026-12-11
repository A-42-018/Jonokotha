import Link from "next/link";
import { flagOrDemo } from "@/lib/demo-mode-server";
import { notFound } from "next/navigation";
import { PbList } from "@/components/r2/Pb";
import { buttonClass } from "@/components/ui/Button";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { R2 } from "@/lib/flags-r2";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("r2PbTitle");

export const dynamic = "force-dynamic";

/** Participatory budgeting (F8.6, Release 2). */
export default async function Budgeting() {
  if (!(await flagOrDemo(R2.budgeting))) notFound();
  const t = dict[await getLang()];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72 space-y-1">
          <h1 className="jk-h1">{t.r2PbTitle}</h1>
          <p className="text-muted">{t.r2PbLead}</p>
        </div>
        {R2.budget && <Link href="/budget" className={`${buttonClass({ variant: "secondary" })} !rounded-full`}>{t.b4PbBudgetLink}</Link>}
      </div>
      <PbList constituency={(await getConstituencyId()) ?? DEMO_CONSTITUENCY.id} />
    </div>
  );
}
