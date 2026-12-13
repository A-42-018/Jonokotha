import CasesPanel from "@/components/office/ws/CasesPanel";
import { flagOrDemo } from "@/lib/demo-mode-server";
import { AI_SORT } from "@/lib/flags-ai-sort";
import { officePage } from "@/lib/office-page";

export default async function Page() {
  const sortOn = await flagOrDemo(AI_SORT);
  return officePage("/office/issues", (t) => t.owAllTitle, (t) => t.owAllLead, (_, can) => <CasesPanel mode="all" aiSort={sortOn && can.assign} />);
}
