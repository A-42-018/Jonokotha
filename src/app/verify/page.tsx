import type { Metadata } from "next";
import { HelpIcon } from "@/components/help/HelpParts";
import { buttonClass } from "@/components/ui/Button";
import CentreCard from "@/components/ui/CentreCard";
import { cx } from "@/components/ui/cx";
import { controlClass } from "@/components/ui/Field";
import { dict, getLang } from "@/lib/i18n";
import { fmtDay } from "@/lib/format";
import { normaliseRef } from "@/lib/issue-ref";
import { verifyReceipt } from "@/lib/receipt/verify";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
// A receipt link is for the holder; it is not for search engines.
export async function generateMetadata(): Promise<Metadata> {
  const t = dict[await getLang()];
  return { title: `${t.rvTitle} — ${t.appName}`, robots: { index: false, follow: false } };
}

/** Public receipt check (WP 2): Authentic, Withdrawn or Cannot verify. Proves filing, not that the report is true. No personal data, no exact location. */
export default async function VerifyPage({ searchParams }: PageProps<"/verify">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const ref = normaliseRef(one(sp.ref)), sig = one(sp.sig).trim();
  const lang = await getLang(), t = dict[lang];
  // A sent but half-empty form says what to type, instead of showing nothing.
  const missing = ("ref" in sp || "sig" in sp) && (!one(sp.ref).trim() || !sig);
  const asked = !missing && !!(one(sp.ref) || sig);
  const r = asked ? (ref && sig ? await verifyReceipt(await supabaseServer(), ref, sig) : { state: "cannot_verify" as const }) : null;
  // Each answer has its own tint, icon and words, so it never rests on colour alone.
  const look = r?.state === "authentic" ? { box: "jk-mint border-civic", icon: "check" as const }
    : r?.state === "withdrawn" ? { box: "jk-amber-soft border-amber", icon: "clock" as const }
    : { box: "bg-danger/10 border-danger", icon: "cross" as const };
  const title = r?.state === "authentic" ? t.rvAuthentic : r?.state === "withdrawn" ? t.rvWithdrawn : t.rvCannot;
  const body = r?.state === "authentic" ? t.rvAuthenticBody : r?.state === "withdrawn" ? t.rvWithdrawnBody : t.rvCannotBody;
  const rows = !r || r.state === "cannot_verify" ? [] : [
    { name: t.rcRef, value: r.ref },
    { name: t.rcDate, value: fmtDay(r.filed_on!, lang) },
    ...(r.is_public && r.area ? [{ name: t.rcArea, value: r.area }] : []),
    ...(r.is_public && r.category ? [{ name: t.rcCategory, value: (t.cats as Record<string, string>)[r.category] ?? r.category }] : []),
    ...(r.is_public && r.status ? [{ name: t.rcStatus, value: (t.statuses as Record<string, string>)[r.status] ?? r.status }] : []),
  ];
  const input = cx(controlClass(false), "mt-1 min-h-12");
  return (
    <CentreCard icon="qr" title={t.rvTitle} lead={t.auVerifyLead}>
      {/* The answer comes first: a person who scanned a receipt should not have to scroll to it. */}
      {r && (
        <section role="status" aria-live="polite" className="space-y-3">
          <div className={cx("space-y-1 rounded-xl border-s-4 p-4", look.box)}>
            <p className="flex items-center gap-2 text-lg font-bold"><HelpIcon name={look.icon} className="size-6" />{title}</p>
            <p>{body}</p>
          </div>
          {rows.length > 0 && (
            <dl className="text-sm">
              {rows.map((row) => (
                <div key={row.name} className="flex justify-between gap-3 border-b border-slate-200 py-1.5"><dt className="text-muted">{row.name}</dt><dd className="text-end font-medium">{row.value}</dd></div>
              ))}
            </dl>
          )}
          {r.state !== "cannot_verify" && r.is_public === false && <p className="text-sm">{t.rvPrivate}</p>}
          {r.state !== "cannot_verify" && r.is_public && <a className={cx(buttonClass({ variant: "secondary", full: true }), "!rounded-full")} href={`/issue/${r.ref}`}>{t.rvSeeCase}</a>}
          <p className="text-sm font-medium">{t.rvProves}</p>
          <p className="text-sm text-muted">{t.rcNoPersonal}</p>
        </section>
      )}
      {missing && <p role="alert" className="mb-3 rounded-xl border border-danger/40 bg-danger/10 p-3 text-danger">{t.rvNeedBoth}</p>}
      <form method="get" action="/verify" className={cx("space-y-3", r && "border-t border-slate-200 pt-4")}>
        {r && <h2 className="font-semibold">{t.rvManual}</h2>}
        <label className="block text-sm font-medium">{t.rcRef}<input name="ref" defaultValue={one(sp.ref)} maxLength={40} autoComplete="off" className={input} placeholder="JK-2026-1" /></label>
        <label className="block text-sm font-medium">{t.rvCode}<input name="sig" defaultValue={sig} maxLength={80} autoComplete="off" className={cx(input, "font-mono")} /></label>
        <button type="submit" className={cx(buttonClass({ size: "lg", full: true }), "jk-cta jk-cta-green !rounded-full")}>
          <HelpIcon name="shield" />
          {t.rvCheck}
        </button>
      </form>
      <p className="jk-sand rounded-xl p-3 text-center text-sm">{t.auQrHint}</p>
    </CentreCard>
  );
}
