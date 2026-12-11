import Link from "next/link";
import OfficeR11 from "@/components/office/ws/OfficeR11";
import ReportsPanel from "@/components/office/ws/ReportsPanel";
import { FLAGS } from "@/lib/flags-more";
import { dict, getLang } from "@/lib/i18n";
import { officePage } from "@/lib/office-page";

const link = "inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4";

export default async function Page() {
  const t = dict[await getLang()];
  return officePage("/office/analytics", (d) => d.owAnTitle, null, (c) => (
    <div className="space-y-6">
      <p className="flex flex-wrap gap-x-5">
        <Link href={`/print/report-card/${c}`} className={link}>{t.arcCardLink}</Link>
        <Link href={`/print/poster/${c}`} className={link}>{t.arcPosterLink}</Link>
      </p>
      <ReportsPanel constituency={c} />
      {(FLAGS.officeRelease11 || FLAGS.consultations) && <OfficeR11 constituency={c} />}
    </div>
  ));
}
