import ApprovalsPanel from "@/components/office/ws/ApprovalsPanel";
import { officePage } from "@/lib/office-page";

export default function Page() {
  return officePage("/office/approvals", (t) => t.apTitle, (t) => t.apLead, (c) => <ApprovalsPanel constituency={c} />);
}
