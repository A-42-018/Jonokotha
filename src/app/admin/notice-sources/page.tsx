import { notFound } from "next/navigation";
import SourceAdmin from "@/components/notices-admin/SourceForm";
import { adminPage } from "@/lib/admin-page";
import { FLAGS_NT } from "@/lib/flags-nt";

// Collector sources (NT-C1). Administrators only. Hidden until the build-time flag govAdmin is on (NEXT_PUBLIC_FLAG_GOV_ADMIN=1).
export default async function Page() {
  if (!FLAGS_NT.govAdmin) notFound();
  return adminPage("/admin/notice-sources", (t) => t.ncaSourcesTitle, (t) => t.ncaSourcesLead, () => <SourceAdmin />);
}
