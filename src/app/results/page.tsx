import type { Metadata } from "next";
import Link from "next/link";
import Card from "@/components/ui/Card";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { dict, fillNum, fmtDay, fmtNum, getLang, type Dict, type Lang } from "@/lib/i18n";
import { shownCount } from "@/lib/home-data";
import { loadResults, loadSolvedCount, type ResultItem, type ResultPhoto } from "@/lib/results";
import { supabaseServer } from "@/lib/supabase/server";
import { serviceClient } from "@/lib/supabase/service";

export async function generateMetadata(): Promise<Metadata> {
  return { title: dict[await getLang()].rsTitle };
}

const link = "inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4";

function Photo({ p, label, alt }: { p: ResultPhoto; label: string; alt: string }) {
  return (
    <figure className="space-y-1">
      <div className="relative overflow-hidden rounded-lg bg-slate-100">
        {/* Signed, short-lived storage links: a plain img keeps them out of the image optimiser's cache. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.url} alt={alt} width={p.width ?? 800} height={p.height ?? 600} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
        <span className="absolute start-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-sm font-semibold text-white">{label}</span>
      </div>
      {p.caption && <figcaption className="text-sm text-muted">{p.caption}</figcaption>}
    </figure>
  );
}

function ResultCard({ r, t, lang }: { r: ResultItem; t: Dict; lang: Lang }) {
  const cat = t.cats[r.category as keyof Dict["cats"]] ?? r.category;
  return (
    <li className="jk-card space-y-3 p-4">
      <div className="grid grid-cols-2 gap-2">
        <Photo p={r.before} label={t.rsBefore} alt={fillNum(t.rsBeforeAlt, { title: r.title }, lang)} />
        <Photo p={r.after} label={t.rsAfter} alt={fillNum(t.rsAfterAlt, { title: r.title }, lang)} />
      </div>
      <h3 className="text-lg font-semibold leading-snug">
        {r.title}
        {r.isDemo && <span className="ms-2 rounded-full bg-amber/25 px-2 py-0.5 align-middle text-[0.8125rem] font-medium text-amber-900">{t.rsSample}</span>}
      </h3>
      <p className="text-[0.9375rem] text-muted">
        {cat}{r.area ? ` · ${r.area}` : ""} · {t.rsResolvedOn}: {fmtDay(r.resolvedAt, lang)} · <strong className="text-st-done">{fillNum(t.rsDays, { n: r.days }, lang)}</strong>
      </p>
      {r.note && (
        <div>
          <p className="text-sm font-medium">{t.rsOfficeSaid}</p>
          <p className="text-[0.9375rem]">{r.note}</p>
        </div>
      )}
      <Link href={`/issue/${encodeURIComponent(r.ref)}`} className={link}>{t.rsOpen}</Link>
    </li>
  );
}

/**
 * Results (improvement plan row 5): verified solved problems with before and after photos, and the all-time solved count.
 * "Verified" is defined in src/lib/results.ts and explained on the page, so a visitor can see what each card proves.
 */
export default async function Results() {
  const lang = await getLang();
  const t = dict[lang];
  const [count, list] = await Promise.all([
    supabaseServer().then(loadSolvedCount).catch(() => ({ ok: false }) as const),
    loadResults(serviceClient()),
  ]);
  const n = count.ok ? shownCount(count.data) : null;
  const area = (await getConstituencyId().catch(() => null)) ?? DEMO_CONSTITUENCY.id;
  return (
    <div className="space-y-6">
      <h1 className="jk-h1">{t.rsTitle}</h1>
      <p className="text-muted">{t.rsLead}</p>

      <section aria-labelledby="rs-count" className="jk-card flex flex-wrap items-center gap-x-4 gap-y-1 p-4 lg:p-6">
        <h2 id="rs-count" className="order-2 text-[1.0625rem] font-medium text-ink-2">{t.rsCountLabel}</h2>
        {count.ok
          ? <p className={`order-1 font-heading font-bold text-st-done ${n === null ? "text-xl" : "text-4xl lg:text-5xl"}`}>{n === null ? t.rsCountFew : fmtNum(n, lang)}</p>
          : <p role="alert" className="order-1 text-[0.9375rem]">{t.rsCountError}</p>}
      </section>

      <Card tone="info" title={t.rsHowTitle}>
        <ul className="list-disc space-y-1 ps-5">{[t.rsHow1, t.rsHow2, t.rsHow3, t.rsHow4].map((x) => <li key={x}>{x}</li>)}</ul>
      </Card>

      <section aria-labelledby="rs-list" className="space-y-3">
        <h2 id="rs-list" className="text-[1.375rem] font-semibold">{t.rsListTitle}</h2>
        {!list.ok ? <p role="alert" className="rounded-xl border border-amber/60 bg-amber/10 p-3">{t.rsError}</p>
          : list.data.length === 0 ? <p className="rounded-xl border border-slate-200 p-4 text-muted">{t.rsEmpty}</p>
          : <ul className="grid gap-4 md:grid-cols-2">{list.data.map((r) => <ResultCard key={r.ref} r={r} t={t} lang={lang} />)}</ul>}
      </section>

      <section aria-labelledby="rs-sheets" className="space-y-1">
        <h2 id="rs-sheets" className="text-lg font-semibold">{t.arcSheets}</h2>
        <p className="flex flex-wrap gap-x-5">
          <Link href={`/print/report-card/${area}`} className={link}>{t.arcCardLink}</Link>
          <Link href={`/print/poster/${area}`} className={link}>{t.arcPosterLink}</Link>
        </p>
      </section>

      <Link href="/report" className={link}>{t.rsReportCta}</Link>
    </div>
  );
}
