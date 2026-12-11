import OfficePlan from "@/components/office/OfficePlan";
import GroupDict from "@/components/ui/GroupDict";
import { officePage } from "@/lib/office-page";

export default function Page() {
  return officePage("/office/plan", (t) => t.plnTitle, null, (c) => <GroupDict groups={["sales"]}><OfficePlan constituency={c} /></GroupDict>);
}
