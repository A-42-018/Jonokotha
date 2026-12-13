import Link from "next/link";
import AnnouncementComposer from "@/components/office/AnnouncementComposer";
import DisasterModeCard from "@/components/office/DisasterModeCard";
import AreaAlertComposer from "@/components/channels/AreaAlertComposer";
import NoAccess from "@/components/ui/NoAccess";
import { getConstituencyId } from "@/lib/constituency-server";
import { FLAGS } from "@/lib/flags-more";
import { guardStaff } from "@/lib/guard";
import { officeArea } from "@/lib/office-page";
import { dict, getLang } from "@/lib/i18n";

export default async function Announcements() {
  const t = dict[await getLang()];
  const { denied, actor } = await guardStaff("/office/announcements");
  if (denied) return <NoAccess t={t} email={denied.email} role={denied.role} next="/office/announcements" />;
  // The staff member's own office, never just the area picked in the browser.
  const area = officeArea(actor?.offices.map((o) => o.constituencyKey).filter(Boolean) ?? [], await getConstituencyId());
  return (
    <div className="space-y-4">
      <Link href="/office" className="inline-flex min-h-11 items-center text-civic underline">← {t.anBack}</Link>
      <h1 className="jk-h1">{t.anTitle}</h1>
      <p className="text-muted">{t.anLead}</p>
      <AnnouncementComposer constituency={area} />
      <DisasterModeCard constituency={area} />
      {(FLAGS.channels || FLAGS.officeRelease11) && <AreaAlertComposer constituency={area} />}
    </div>
  );
}
