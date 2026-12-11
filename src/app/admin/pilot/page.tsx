import { KpiBaselinePanel, PilotPanel } from "@/components/admin/console/AdminPilot";
import AdminUsage from "@/components/admin/console/AdminUsage";
import GroupDict from "@/components/ui/GroupDict";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  return adminPage("/admin/pilot", (t) => t.plPageTitle, (t) => t.plPageLead, () => (
    <div className="space-y-8">
      <PilotPanel />
      <KpiBaselinePanel />
      <GroupDict groups={["sales"]}><AdminUsage /></GroupDict>
    </div>
  ));
}
