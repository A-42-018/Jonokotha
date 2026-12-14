import Link from "next/link";
import CaseTable from "@/components/office/CaseTable";
import OfficeCharts from "@/components/office/OfficeCharts";
import OfficeLive from "@/components/office/OfficeLive";
import OfficeTour from "@/components/office/OfficeTour";
import Overview from "@/components/office/Overview";
import NoAccess from "@/components/ui/NoAccess";
import State from "@/components/ui/State";
import { dict, getLang } from "@/lib/i18n";
import { nowMs } from "@/lib/explore";
import { overviewStats } from "@/lib/office";
import { listCases } from "@/lib/store";
import { guardStaff } from "@/lib/guard";
import { getConstituencyId } from "@/lib/constituency-server";
import { officeArea } from "@/lib/office-page";
import { loadQueueSignals } from "@/lib/office-queue-service";
import { OFFICE_PERMISSIONS } from "@/lib/auth";
import { flagOrDemo } from "@/lib/demo-mode-server";
import { AI_SORT } from "@/lib/flags-ai-sort";
import WaitingCheck from "@/components/office/work/WaitingCheck";
import { workOrdersOn } from "@/lib/work-orders-flag";

export default async function Office() {
  const lang = await getLang();
  const t = dict[lang];
  const { sb, user, denied, actor } = await guardStaff("/office");
  if (denied) {
    // A moderator is folded into "citizen" by currentUser; say clearly that this is not their workspace and where theirs is (B15).
    const { data: p } = await sb.from("profiles").select("role").eq("id", user.id).maybeSingle();
    return <NoAccess t={t} email={denied.email} role={denied.role} next="/office" moderator={p?.role === "moderator"} />;
  }
  // Timers, exact counts, suggested priority and flags: one read, limited to the caller's own office by the database. A part that fails shows as "not available".
  const area = officeArea(actor?.offices.map((o) => o.constituencyKey).filter((k): k is string => !!k) ?? [], await getConstituencyId());
  // The AI sort is behind its own switch (demo mode shows it with a sample). The page only reads stored suggestions; the button is the only thing that calls the AI.
  const sortOn = await flagOrDemo(AI_SORT);
  // The case list, the queue signals and the work-orders switch do not depend on each other, so they are asked together.
  const [cases, signals, work] = await Promise.all([listCases(sb), loadQueueSignals(sb, area, { ai: sortOn }), workOrdersOn(sb)]);
  // UI hint only: the database stays the authority and refuses the rest.
  const mayIn = (action: "assign" | "update") => actor?.role === "admin" || !!actor?.offices.some((o) => o.constituencyKey === area && OFFICE_PERMISSIONS[o.officeRole][action]);
  const aiSort = sortOn ? { constituency: area, canSort: mayIn("assign"), canDecide: mayIn("update") } : undefined;
  const now = nowMs();
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.odOverview}</h1>
      <OfficeTour />
      <OfficeLive />
      {work && <WaitingCheck />}
      {work && actor?.offices.some((o) => o.officeRole === "agency_liaison") && <p><Link href="/engineer" className="inline-flex min-h-11 items-center font-medium text-civic underline">{t.wkeTitle}: {t.wkeLead}</Link></p>}
      <Overview o={overviewStats(cases, now)} t={t} lang={lang} signals={signals} />
      <OfficeCharts cases={cases} t={t} lang={lang} />
      {cases.length === 0 ? <State kind="officeEmpty" title={t.emptyQueue} as="h2" /> : <CaseTable cases={cases} signals={signals} now={now} aiSort={aiSort} />}
    </div>
  );
}
