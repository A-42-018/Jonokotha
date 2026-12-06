import { KnowledgePanel } from "@/components/admin/console/AdminConsole";
import { KnowledgeSourcesPanel } from "@/components/admin/console/AdminRest";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  return adminPage("/admin/knowledge", (t) => t.acKnowTitle, (t) => t.acKnowLead, () => (
    <div className="space-y-4">
      <KnowledgePanel />
      <KnowledgeSourcesPanel />
    </div>
  ));
}
