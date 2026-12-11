import type { Metadata } from "next";
import Link from "next/link";
import NetworkMap from "@/components/transparency/NetworkMap";
import Card from "@/components/ui/Card";
import { AGENCIES } from "@/lib/demo-data";
import { dict, fmtDay, getLang } from "@/lib/i18n";
import { buildNetwork } from "@/lib/network";
import { getAgencies } from "@/lib/store";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: dict[await getLang()].netTitle };
}

/** Which office usually deals with which kind of problem, from the same directory that routing uses. */
export default async function WhoHandlesWhat() {
  const lang = await getLang(), t = dict[lang];
  const agencies = await supabaseServer().then(getAgencies).catch(() => AGENCIES);
  const net = buildNetwork(agencies, lang, (c) => t.cats[c]);
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="jk-h1">{t.netTitle}</h1>
        <p className="text-muted">{t.netLead}</p>
      </div>
      <Card tone="info"><p>{t.netCaveat}</p></Card>
      <Card>
        <p className="mb-3 text-sm text-muted">{t.netPick}</p>
        <NetworkMap net={net} label={t.netMap} />
      </Card>
      <section aria-labelledby="net-list" className="space-y-3">
        <h2 id="net-list" className="jk-h2">{t.netList}</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {net.offices.map((o) => (
            <li key={o.id} className="jk-card space-y-1 rounded-2xl p-4">
              <h3 className="jk-h3">{o.name}</h3>
              <p>{o.categories.join(", ")}</p>
              {o.url && <p className="text-sm"><a href={o.url} className="inline-flex min-h-11 items-center text-civic underline" rel="noopener noreferrer">{o.source}</a></p>}
              {o.checkedAt && <p className="text-sm text-muted">{t.netChecked}: {fmtDay(o.checkedAt, lang)}</p>}
            </li>
          ))}
        </ul>
      </section>
      <p><Link href="/report" className="inline-flex min-h-11 items-center text-civic underline">{t.netReport}</Link></p>
    </div>
  );
}
