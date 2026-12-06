import { HealthPanel } from "@/components/admin/console/AdminConsole";
import { HealthDetailPanel } from "@/components/admin/console/AdminRest";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  return adminPage("/admin/health", (t) => t.acHealthTitle, (t) => t.acHealthLead, () => (
    <div className="grid gap-4 md:grid-cols-2">
      <HealthPanel />
      <HealthDetailPanel />
    </div>
  ));
}
