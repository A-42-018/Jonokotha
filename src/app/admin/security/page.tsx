import { PageLink } from "@/components/admin/console/AdminConsole";
import { AlertsPanel, EnforcementPanel } from "@/components/admin/console/AdminPanels";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  return adminPage("/admin/security", (t) => t.acSecTitle, (t) => t.acSecLead, (t) => (
    <div className="space-y-8">
      <EnforcementPanel />
      <AlertsPanel />
      <PageLink href="/admin/audit">{t.acAuditLink}</PageLink>
    </div>
  ));
}
