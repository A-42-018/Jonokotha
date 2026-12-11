import MonthlyStatement from "@/components/office/MonthlyStatement";
import GroupDict from "@/components/ui/GroupDict";
import { officePage } from "@/lib/office-page";

export default function Page() {
  return officePage("/office/plan/statement", (t) => t.usgTitle, (t) => t.usgLead, (c) => <GroupDict groups={["sales"]}><MonthlyStatement constituency={c} /></GroupDict>);
}
