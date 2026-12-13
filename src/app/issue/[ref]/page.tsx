import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import IssueView from "@/components/issue/IssueView";
import GroupDict from "@/components/ui/GroupDict";
import type { Metadata } from "next";
import { dict, getLang } from "@/lib/i18n";
import { issueMetadata } from "@/lib/share";
import { readReferral } from "@/lib/referral";
import { getCase } from "@/lib/store";
import { currentUser, supabaseServer } from "@/lib/supabase/server";
import { DEMO_SOLVED_COOKIE, demoCaseRecord } from "@/lib/demo/cases";
import { isDemoRef } from "@/lib/demo-mode";
import { demoOn } from "@/lib/demo-mode-server";
import { workOrdersOn } from "@/lib/work-orders-flag";

/** Open Graph tags so links shared to WhatsApp/Facebook show title, category and area (never the description or reporter). */
export async function generateMetadata({ params }: PageProps<"/issue/[ref]">): Promise<Metadata> {
  const { ref } = await params;
  const c = await getCase(await supabaseServer(), ref).catch(() => undefined);
  if (!c) return {};
  const t = dict[await getLang()];
  return issueMetadata(c, t.cats[c.category], process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000", t.appName);
}

export default async function Issue({ params }: PageProps<"/issue/[ref]">) {
  const { ref } = await params;
  const sb = await supabaseServer();
  const lang = await getLang();
  // Simulated demo mode: an example ref is answered from code, never looked up in the database.
  const demo = isDemoRef(ref) && (await demoOn());
  const c = demo ? demoCaseRecord(ref, lang, (await cookies()).get(DEMO_SOLVED_COOKIE)?.value) : await getCase(sb, ref);
  if (!c) notFound();
  let signedIn = false;
  try { signedIn = !!(await currentUser()).user || (await demoOn()); } catch { /* signed out */ }
  // The public point is already approximate (grid cell centre); the exact spot stays private.
  const pt = demo ? null : (await sb.from("public_cases").select("public_lat,public_lng").eq("ref", ref).maybeSingle()).data as { public_lat: number | null; public_lng: number | null } | null;
  const place = pt?.public_lat != null && pt.public_lng != null ? { lat: pt.public_lat, lng: pt.public_lng, sample: false } : null;
  // The photo and video strings are page-scoped (see lib/client-dict.ts), so they ride with this page only.
  const work = await workOrdersOn(sb);
  return <GroupDict groups={work ? ["reportMedia", "work"] : ["reportMedia"]}><IssueView c={c} t={dict[lang]} lang={lang} signedIn={signedIn} place={place} work={work} referral={signedIn && !demo ? await readReferral(sb, ref) : null} /></GroupDict>;
}
