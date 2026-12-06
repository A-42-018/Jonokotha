import { CategoriesPanel, SlaPanel } from "@/components/admin/console/AdminPanels";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  return adminPage("/admin/categories", (t) => t.acCatTitle, (t) => t.acCatLead, () => (
    <div className="space-y-8">
      <SlaPanel />
      <CategoriesPanel />
    </div>
  ));
}
