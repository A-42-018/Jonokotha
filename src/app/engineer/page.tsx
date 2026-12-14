import { notFound } from "next/navigation";
import EngineerBoard from "@/components/office/work/EngineerBoard";
import TutorialButton from "@/components/help/TutorialButton";
import NoAccess from "@/components/ui/NoAccess";
import { demoOn } from "@/lib/demo-mode-server";
import { guardStaff } from "@/lib/guard";
import { dict, getLang } from "@/lib/i18n";
import { workOrdersOn } from "@/lib/work-orders-flag";

/** Engineer office dashboard. Who sees which order is decided by the database (work_mine), not here. */
export default async function Engineer({ searchParams }: PageProps<"/engineer">) {
  const { order } = await searchParams;
  const t = dict[await getLang()];
  // Simulated demo: no sign-in and no database; every call is answered in the browser.
  if (!(await demoOn())) {
    const { sb, denied } = await guardStaff("/engineer");
    if (denied) return <NoAccess t={t} email={denied.email} role={denied.role} next="/engineer" />;
    if (!(await workOrdersOn(sb))) notFound();
  }
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <TutorialButton id="engineer" />
      <header className="space-y-1">
        <h1 className="jk-h1">{t.wkeTitle}</h1>
        <p className="text-muted">{t.wkeLead}</p>
      </header>
      <EngineerBoard orderId={typeof order === "string" ? order : undefined} />
    </div>
  );
}
