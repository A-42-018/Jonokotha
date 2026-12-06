import { KpiBaselinePanel, PilotPanel } from "@/components/admin/console/AdminPilot";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  return adminPage("/admin/pilot", (t) => t.plPageTitle, (t) => t.plPageLead, () => (
    <div className="space-y-8">
      <PilotPanel />
      <KpiBaselinePanel />
    </div>
  ));
}
