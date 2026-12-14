import DocsAdmin from "@/components/admin/DocsAdmin";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  return adminPage("/admin/docs", (t) => t.dxTitle, (t) => t.dxLead, () => <DocsAdmin />);
}
