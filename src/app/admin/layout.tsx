import GroupDict from "@/components/ui/GroupDict";
import PanelSidebar from "@/components/ui/PanelSidebar";
import { adminSections } from "@/lib/admin-sections";
import { dict, getLang } from "@/lib/i18n";
import { currentUser } from "@/lib/supabase/server";

/** Admin workspace frame (same navy menu as the office). Each page still guards the admin role itself. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const t = dict[await getLang()];
  // Only people who can use the menu get it: an admin sees all of it, a moderator the one moderation link, everyone else nothing.
  let role: string | undefined;
  try { role = (await currentUser()).actor?.role; } catch { /* database unreachable: the pages guard themselves */ }
  const all = [{ href: "/admin", label: t.adNavHome, exact: true }, ...adminSections(t).map((s) => ({ href: s.href, label: s.nav }))];
  const links = role === "admin" ? all : role === "moderator" ? all.filter((l) => l.href === "/admin/moderation") : [];
  if (links.length === 0) return <div className="min-w-0"><GroupDict groups={["admin"]}>{children}</GroupDict></div>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <PanelSidebar aria={t.adNavAria} title={t.appName} links={links} />
      <div className="min-w-0"><GroupDict groups={["admin"]}>{children}</GroupDict></div>
    </div>
  );
}
