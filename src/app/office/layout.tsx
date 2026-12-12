import GroupDict from "@/components/ui/GroupDict";
import PanelSidebar from "@/components/ui/PanelSidebar";
import { FLAGS } from "@/lib/flags-more";
import { FLAGS_NT } from "@/lib/flags-nt";
import { R2 } from "@/lib/flags-r2";
import { dict, getLang } from "@/lib/i18n";
import { homeRoles, type HomeRole } from "@/lib/landing";
import { currentUser } from "@/lib/supabase/server";

const SIDE_MENU: Partial<Record<HomeRole, string[]>> = {
  case_officer: ["/office", "/office/mine", "/office/issues", "/office/map", "/office/help"],
  agency_liaison: ["/office/agency", "/office/help"],
};

/** Office workspace frame (masterplan §6.3): navy side menu from lg, a scrolling strip on phones. Each page still guards the staff role itself. */
export default async function OfficeLayout({ children }: LayoutProps<"/office">) {
  const t = dict[await getLang()];
  // Not staff (a citizen, a moderator, or nobody signed in): the page itself shows the sign-in or "no access" screen; no side menu of links they cannot use (B15).
  let isStaff = false;
  let role: HomeRole | undefined;
  try {
    const me = await currentUser();
    isStaff = me.isStaff;
    if (me.actor) role = homeRoles({ platformRole: me.actor.role, offices: me.actor.offices.map((o) => o.officeRole) })[0];
  } catch { /* database unreachable: show the plain frame */ }
  if (!isStaff) return <div className="min-w-0"><GroupDict groups={["office", "reportMedia"]}>{children}</GroupDict></div>;
  const all = [
    { href: "/office", label: t.owNavOverview, exact: true },
    { href: "/office/mine", label: t.owNavMine },
    { href: "/office/issues", label: t.owNavAll },
    { href: "/office/map", label: t.ooNav },
    { href: "/office/themes", label: t.tuThemesOffice },
    { href: "/office/ideas", label: t.owNavIdeas },
    { href: "/office/questions", label: t.owNavQuestions },
    { href: "/office/projects", label: t.owNavProjects },
    { href: "/office/polls", label: t.owNavPolls },
    ...(FLAGS_NT.areaEvents ? [{ href: "/office/events", label: t.aeoNav }] : []),
    ...(FLAGS.consultations || FLAGS.officeRelease11 ? [{ href: "/office/consultations", label: t.ofcTitle }] : []),
    ...(FLAGS.commitments || FLAGS.officeRelease11 ? [{ href: "/office/commitments", label: t.tkoTitle }] : []),
    ...(FLAGS.priorities || FLAGS.officeRelease11 ? [{ href: "/office/priorities", label: t.prxoTitle }] : []),
    ...(R2.budget ? [{ href: "/office/budget", label: t.r2BgOfficeTitle }] : []),
    ...(R2.budgeting ? [{ href: "/office/budgeting", label: t.r2PbOfficeTitle }] : []),
    ...(R2.assisted ? [{ href: "/office/volunteers", label: t.r2AsOfficeTitle }] : []),
    ...(R2.regional ? [{ href: "/office/region", label: t.r2RgTitle }] : []),
    { href: "/office/analytics", label: t.owNavAnalytics },
    { href: "/office/announcements", label: t.odAnnouncements },
    { href: "/office/approvals", label: t.apNav },
    { href: "/office/agency", label: t.lsNav },
    { href: "/office/staff", label: t.owNavStaff },
    { href: "/office/audit", label: t.owNavAudit },
    { href: "/office/plan", label: t.plnNav },
    { href: "/office/settings", label: t.owNavSettings },
    { href: "/office/help", label: t.otOpen },
  ];
  // A case officer and an agency liaison see only their own work; an MP, an office manager and an admin see the whole office.
  const own = role ? SIDE_MENU[role] : undefined;
  const links = own ? all.filter((l) => own.includes(l.href)) : all;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <PanelSidebar aria={t.rfOfficeNav} title={t.appName} links={links} />
      <div className="min-w-0"><GroupDict groups={["office", "reportMedia"]}>{children}</GroupDict></div>
    </div>
  );
}
