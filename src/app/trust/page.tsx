import type { Metadata } from "next";
import Link from "next/link";
import { dict, getLang } from "@/lib/i18n";
import { fmtDay } from "@/lib/format";
import { demoOn } from "@/lib/demo-mode-server";
import { publicFingerprints } from "@/lib/audit/chain";
import { supabaseServer } from "@/lib/supabase/server";
import { historyState, TRUST_CLAIMS } from "@/lib/trust";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: dict[await getLang()].fpTrPageTitle };
}

/** The most recent published daily fingerprint, or null (also in demo mode and on any failure). A fingerprint is not a check, so it is never shown as one. */
async function latestFingerprintDay(): Promise<string | null> {
  if (await demoOn()) return null;
  try {
    const r = await publicFingerprints(await supabaseServer(), 1);
    return r.fingerprints[0]?.day ?? null;
  } catch { return null; }
}

export default async function Trust() {
  const lang = await getLang();
  const t = dict[lang];
  const day = await latestFingerprintDay();
  // No repeatable check of the history runs in the app, so this is always "none" today.
  const history = historyState(null);
  return (
    <div className="space-y-5">
      <h1 className="jk-h1">{t.fpTrPageTitle}</h1>
      <p className="text-ink-2">{t.fpTrLead}</p>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
        {TRUST_CLAIMS.map((c) => (
          <li key={c.id} className="jk-card space-y-2 rounded-2xl p-4">
            <p>{t[c.key as keyof typeof t] as string}</p>
            <details className="text-sm text-muted">
              <summary className="inline-flex min-h-11 cursor-pointer items-center text-civic underline">{t.fpTrEvidence}</summary>
              <ul className="mt-1 space-y-0.5">{c.evidence.map((e) => <li key={e}><code className="break-all">{e}</code></li>)}</ul>
            </details>
          </li>
        ))}
      </ul>
      <section aria-labelledby="tr-history" className="jk-card space-y-2 rounded-2xl p-4">
        <h2 id="tr-history" className="jk-h2">{t.fpTrHistoryTitle}</h2>
        <p>{t.fpTrHistoryHow}</p>
        <p>{t[`fpTcHistory_${history}`]}</p>
        <p className="text-sm text-muted">{day ? t.fpTrLatest.replace("{day}", fmtDay(day, lang)) : t.fpTrNoLatest}</p>
        <details className="text-sm text-muted">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-civic underline">{t.fpTrEvidence}</summary>
          <ul className="mt-1 space-y-0.5"><li><code>src/lib/audit/chain.ts</code></li><li><code>docs/aibc/tamper-evident-history.md</code></li></ul>
        </details>
      </section>
      <p className="flex flex-wrap gap-x-4"><Link href="/privacy" className="inline-flex min-h-11 items-center text-civic underline">{t.fpTrSeePrivacy}</Link></p>
    </div>
  );
}
