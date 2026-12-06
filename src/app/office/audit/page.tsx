import OfficeAuditLog from "@/components/office/ws/OfficeAuditLog";
import { officePage } from "@/lib/office-page";

export default function Page() {
  return officePage("/office/audit", (x) => x.owAuditTitle, null, (c) => <OfficeAuditLog constituency={c} />);
}
