import { notFound } from "next/navigation";
import GovAdmin from "@/components/gov-admin/GovAdmin";
import { adminPage } from "@/lib/admin-page";
import { FLAGS_NT } from "@/lib/flags-nt";

// Structure of government (NT-G1): bodies, office holders, category map. Hidden until the build-time flag govAdmin is on (NEXT_PUBLIC_FLAG_GOV_ADMIN=1).
export default async function Page() {
  if (!FLAGS_NT.govAdmin) notFound();
  return adminPage("/admin/gov", (t) => t.gvaTitle, (t) => t.gvaLead, () => <GovAdmin />);
}
