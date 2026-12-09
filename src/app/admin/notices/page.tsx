import { notFound } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import ReviewQueue from "@/components/notices-admin/CollectedQueue";
import NoAccess from "@/components/ui/NoAccess";
import { FLAGS_NT } from "@/lib/flags-nt";
import { guardModeration } from "@/lib/guard";
import { dict, getLang } from "@/lib/i18n";

// Review queue of collected notices (NT-C1): administrators AND moderators approve. Hidden until the build-time flag govAdmin is on.
export default async function Page() {
  if (!FLAGS_NT.govAdmin) notFound();
  const t = dict[await getLang()];
  const { denied } = await guardModeration("/admin/notices");
  if (denied) return <NoAccess t={t} email={denied.email} role={denied.role} next="/admin/notices" />;
  return <AdminShell t={t} title={t.ncaQueueTitle} lead={t.ncaQueueLead} current="/admin/notices"><ReviewQueue /></AdminShell>;
}
