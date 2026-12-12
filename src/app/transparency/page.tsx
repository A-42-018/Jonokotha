import Link from "next/link";
import { notFound } from "next/navigation";
import { HelpIcon } from "@/components/help/HelpParts";
import AreaFigures from "@/components/transparency/AreaFigures";
import Trends from "@/components/transparency/Trends";
import { cx } from "@/components/ui/cx";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { R2 } from "@/lib/flags-r2";
import { dict, getLang } from "@/lib/i18n";
import { supabaseServer } from "@/lib/supabase/server";
import { loadTrend } from "@/lib/trends";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("r2Hub");

export const dynamic = "force-dynamic";

/**
 * Hub of the Release 2 public pages (F8.*), with the area's response figures on top. It exists so the menus on every page do not grow (the first-load budget has 62 bytes left).
 * It lists only the sections whose flag is on, and is linked from About and Help when any is.
 */
export default async function Transparency() {
  const lang = await getLang(), t = dict[lang];
  const area = (await getConstituencyId()) ?? DEMO_CONSTITUENCY.id;
  const items = [
    { href: "/transparency/decisions", title: t.dlLink, lead: t.dlLinkLead },
    { href: "/transparency/network", title: t.netTitle, lead: t.netLead },
    R2.budget && { href: "/budget", title: t.r2BgTitle, lead: t.r2BgLead },
    R2.budgeting && { href: "/budgeting", title: t.r2PbTitle, lead: t.r2PbLead },
    R2.openData && { href: "/open-data", title: t.r2OdTitle, lead: t.r2OdLead },
    R2.mpRecords && { href: "/mp-records", title: t.r2MrTitle, lead: t.r2MrLead },
    R2.rti && { href: "/rti", title: t.r2RtTitle, lead: t.r2RtLead },
    R2.assisted && { href: "/volunteer", title: t.r2AsTitle, lead: t.r2AsLead },
  ].filter(Boolean) as { href: string; title: string; lead: string }[];
  if (items.length === 0) notFound();
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="jk-h1">{t.r2Hub}</h1>
        <p className="text-muted">{t.r2HubLead}</p>
      </div>
      <AreaFigures constituency={area} />
      <Trends lang={lang} trend={await supabaseServer().then((sb) => loadTrend(sb, area, area === DEMO_CONSTITUENCY.id)).catch(() => ({ ok: false }) as const)} />
      <section aria-labelledby="tr-more" className="space-y-3">
        <h2 id="tr-more" className="jk-h2">{t.b4TrMore}</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i, n) => (
            // The whole card is the link (the heading's ::after covers it).
            <li key={i.href} className={cx("jk-card relative flex flex-col gap-1 rounded-2xl p-4 focus-within:outline-2 focus-within:outline-civic", n === 0 && "border-s-4 border-civic")}>
              <h3 className="jk-h3 flex items-start justify-between gap-2">
                <Link href={i.href} className="min-w-0 break-words after:absolute after:inset-0">{i.title}</Link>
                <HelpIcon name="arrow" className="mt-1 size-5 text-civic" />
              </h3>
              <p className="text-sm text-muted">{i.lead}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
