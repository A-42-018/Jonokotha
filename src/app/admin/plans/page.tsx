import { PlansPanel } from "@/components/admin/console/AdminPlans";
import GroupDict from "@/components/ui/GroupDict";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  return adminPage("/admin/plans", (t) => t.plnAdminTitle, (t) => t.plnAdminLead, () => <GroupDict groups={["sales"]}><PlansPanel /></GroupDict>);
}
