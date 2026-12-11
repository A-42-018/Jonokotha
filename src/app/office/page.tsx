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

export default async function Office() {
  const lang = await getLang();
  const t = dict[lang];
  const { sb, user, denied, actor } = await guardStaff("/office");
  if (denied) {
    // A moderator is folded into "citizen" by currentUser; say clearly that this is not their workspace and where theirs is (B15).
    const { data: p } = await sb.from("profiles").select("role").eq("id", user.id).maybeSingle();
    return <NoAccess t={t} email={denied.email} role={denied.role} next="/office" moderator={p?.role === "moderator"} />;
  }
  const cases = await listCases(sb);
  // Timers, exact counts, suggested priority and flags: one read, limited to the caller's own office by the database. A part that fails shows as "not available".
  const area = officeArea(actor?.offices.map((o) => o.constituencyKey).filter((k): k is string => !!k) ?? [], await getConstituencyId());
  const signals = await loadQueueSignals(sb, area);
  const now = nowMs();
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.odOverview}</h1>
      <OfficeTour />
      <OfficeLive />
      <Overview o={overviewStats(cases, now)} t={t} lang={lang} signals={signals} />
      <OfficeCharts cases={cases} t={t} lang={lang} />
      {cases.length === 0 ? <State kind="officeEmpty" title={t.emptyQueue} as="h2" /> : <CaseTable cases={cases} signals={signals} now={now} />}
    </div>
  );
}
