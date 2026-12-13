import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import QueryProvider from "@/components/QueryProvider";
import GroupDict from "@/components/ui/GroupDict";
import { FLAGS_NT } from "@/lib/flags-nt";
import { dict, getLang } from "@/lib/i18n";
import { currentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

/** The publisher workspace (NT-M2). Behind its build flag; a signed-in account is needed and every call is checked again on the server. */
export default async function PublishLayout({ children }: { children: ReactNode }) {
  if (!FLAGS_NT.publisher) notFound();
  const cu = await currentUser().catch(() => null);
  if (!cu?.user) redirect("/login?need=1&next=%2Fpublish");
  // Not a publisher: the page shows "no access" by itself, without the workspace title and links above it.
  if (!cu.actor?.gov?.length) return <GroupDict groups={["publisher", "notices"]}><QueryProvider>{children}</QueryProvider></GroupDict>;
  const t = dict[await getLang()];
  const links = [["/publish", t.gpbNavList], ["/publish/new", t.gpbNavNew], ["/publish/stats", t.gpbNavStats], ["/publish/team", t.gpbNavTeam]] as const;
  return (
    <GroupDict groups={["publisher", "notices"]}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[12rem_minmax(0,1fr)]">
        <nav aria-label={t.gpbNav}>
          <ul className="flex flex-wrap gap-x-4 md:block">
            {links.map(([href, label]) => <li key={href}><Link href={href} className="inline-flex min-h-11 items-center font-medium text-civic underline">{label}</Link></li>)}
          </ul>
        </nav>
        <div className="space-y-4">
          <h1 className="jk-h1">{t.gpbTitle}</h1>
          <QueryProvider>{children}</QueryProvider>
        </div>
      </div>
    </GroupDict>
  );
}
