import { notFound } from "next/navigation";
import ProjectImports from "@/components/notices-admin/ProjectImports";
import { adminPage } from "@/lib/admin-page";
import { FLAGS_NT } from "@/lib/flags-nt";

// Staged government project records (NT-W2). Administrators only. Hidden until the build-time flag govAdmin is on.
export default async function Page() {
  if (!FLAGS_NT.govAdmin) notFound();
  return adminPage("/admin/project-imports", (t) => t.wimTitle, (t) => t.wimLead, () => <ProjectImports />);
}
