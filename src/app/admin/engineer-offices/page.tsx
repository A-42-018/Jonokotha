import { EngineerOfficesPanel } from "@/components/admin/console/EngineerOffices";
import { adminPage } from "@/lib/admin-page";

export default async function Page() {
  return adminPage("/admin/engineer-offices", (t) => t.wkaTitle, (t) => t.wkaLead, () => <EngineerOfficesPanel />);
}
