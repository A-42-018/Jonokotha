import { BoundaryPanel } from "@/components/admin/console/AdminConsole";
import { AreaRecordsPanel } from "@/components/admin/console/AdminRest";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  return adminPage("/admin/constituencies", (t) => t.acAreasTitle, (t) => t.acAreasLead, () => (
    <div className="space-y-4">
      <AreaRecordsPanel />
      <BoundaryPanel />
    </div>
  ));
}
