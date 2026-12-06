import type { Metadata } from "next";
import Badge from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { dict, getLang } from "@/lib/i18n";
import { fmtDay } from "@/lib/format";
import { normaliseRef } from "@/lib/issue-ref";
import { verifyReceipt } from "@/lib/receipt/verify";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
// A receipt link is for the holder; it is not for search engines.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Public receipt check (WP 2): Authentic, Withdrawn or Cannot verify. Proves filing, not that the report is true. No personal data, no exact location. */
export default async function VerifyPage({ searchParams }: PageProps<"/verify">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const ref = normaliseRef(one(sp.ref)), sig = one(sp.sig).trim();
  const lang = await getLang(), t = dict[lang];
  const asked = !!(one(sp.ref) || sig);
  const r = asked ? (ref && sig ? await verifyReceipt(await supabaseServer(), ref, sig) : { state: "cannot_verify" as const }) : null;
  const tone = r?.state === "authentic" ? "success" : r?.state === "withdrawn" ? "warning" : "danger";
  const title = r?.state === "authentic" ? t.rvAuthentic : r?.state === "withdrawn" ? t.rvWithdrawn : t.rvCannot;
  const body = r?.state === "authentic" ? t.rvAuthenticBody : r?.state === "withdrawn" ? t.rvWithdrawnBody : t.rvCannotBody;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="jk-h1">{t.rvTitle}</h1>
      <p className="text-muted">{t.rvLead}</p>
      {r && (
        <section role="status" aria-live="polite" className="space-y-2 rounded-2xl border border-slate-300 bg-white p-4">
          <Badge tone={tone}>{title}</Badge>
          <p>{body}</p>
          {r.state !== "cannot_verify" && (
            <dl className="text-sm">
              <div className="flex justify-between gap-3 border-b border-slate-200 py-1.5"><dt className="text-muted">{t.rcRef}</dt><dd className="font-medium">{r.ref}</dd></div>
              <div className="flex justify-between gap-3 border-b border-slate-200 py-1.5"><dt className="text-muted">{t.rcDate}</dt><dd className="font-medium">{fmtDay(r.filed_on!, lang)}</dd></div>
              {r.is_public && r.area && <div className="flex justify-between gap-3 border-b border-slate-200 py-1.5"><dt className="text-muted">{t.rcArea}</dt><dd className="font-medium">{r.area}</dd></div>}
              {r.is_public && r.category && <div className="flex justify-between gap-3 border-b border-slate-200 py-1.5"><dt className="text-muted">{t.rcCategory}</dt><dd className="font-medium">{(t.cats as Record<string, string>)[r.category] ?? r.category}</dd></div>}
              {r.is_public && r.status && <div className="flex justify-between gap-3 border-b border-slate-200 py-1.5"><dt className="text-muted">{t.rcStatus}</dt><dd className="font-medium">{(t.statuses as Record<string, string>)[r.status] ?? r.status}</dd></div>}
            </dl>
          )}
          {r.state !== "cannot_verify" && r.is_public === false && <p className="text-sm">{t.rvPrivate}</p>}
          {r.state !== "cannot_verify" && r.is_public && <a className={buttonClass({ variant: "secondary" })} href={`/issue/${r.ref}`}>{t.rvSeeCase}</a>}
          <p className="text-sm font-medium">{t.rvProves}</p>
          <p className="text-sm text-muted">{t.rcNoPersonal}</p>
        </section>
      )}
      <details open={!r} className="rounded-2xl border border-slate-300 bg-white p-4">
        <summary className="cursor-pointer font-medium">{t.rvManual}</summary>
        <form method="get" action="/verify" className="mt-3 space-y-3">
          <label className="block text-sm font-medium">{t.rcRef}<input name="ref" defaultValue={one(sp.ref)} maxLength={40} autoComplete="off" className="mt-1 block min-h-11 w-full rounded-xl border border-slate-400 px-3" placeholder="JK-2026-1" /></label>
          <label className="block text-sm font-medium">{t.rvCode}<input name="sig" defaultValue={sig} maxLength={80} autoComplete="off" className="mt-1 block min-h-11 w-full rounded-xl border border-slate-400 px-3 font-mono" /></label>
          <button type="submit" className={buttonClass()}>{t.rvCheck}</button>
        </form>
      </details>
    </div>
  );
}
