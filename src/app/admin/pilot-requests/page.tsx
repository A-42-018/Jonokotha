import { PilotRequestsPanel } from "@/components/admin/console/AdminPilotRequests";
import GroupDict from "@/components/ui/GroupDict";
import { adminPage } from "@/lib/admin-page";

export default function Page() {
  // The office type names come from the sales strings.
  return adminPage("/admin/pilot-requests", (t) => t.prqTitle, (t) => t.prqLead, () => <GroupDict groups={["sales"]}><PilotRequestsPanel /></GroupDict>);
}
