import { FlagsPanel } from "@/components/admin/console/AdminPanels";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  return adminPage("/admin/flags", (t) => t.acFlagsTitle, (t) => t.acFlagsLead, () => <FlagsPanel />);
}
