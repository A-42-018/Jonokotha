import GroupDict from "@/components/ui/GroupDict";
import PanelSidebar from "@/components/ui/PanelSidebar";
import { adminSections } from "@/lib/admin-sections";
import { dict, getLang } from "@/lib/i18n";
import { currentUser } from "@/lib/supabase/server";

/** Admin workspace frame (same navy menu as the office). Each page still guards the admin role itself. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const t = dict[await getLang()];
  // A moderator may only open moderation, so that is the only link they get.
  let moderator = false;
  try { moderator = (await currentUser()).actor?.role === "moderator"; } catch { /* database unreachable: the pages guard themselves */ }
  const all = [{ href: "/admin", label: t.adNavHome, exact: true }, ...adminSections(t).map((s) => ({ href: s.href, label: s.nav }))];
  const links = moderator ? all.filter((l) => l.href === "/admin/moderation") : all;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <PanelSidebar aria={t.adNavAria} title={t.appName} links={links} />
      <div className="min-w-0"><GroupDict groups={["admin"]}>{children}</GroupDict></div>
    </div>
  );
}
