import Link from "next/link";
import type { ReactNode } from "react";
import { fillNum, fmtDate, fmtDay } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { shownCount, type HomeIdea, type HomeRep, type Loaded, type Snapshot } from "@/lib/home-data";
import { metricHref } from "@/lib/metrics";
import { moreNav, primaryNav } from "@/lib/nav-items";
import { sourceHost } from "@/lib/mp-api";

/* Server components only: the home page's first-load JavaScript budget is nearly used up, so nothing here may be a client component. */

const h2 = "text-[1.375rem] font-semibold leading-snug text-foreground lg:text-[1.75rem]";
const link = "inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";
const sampleChip = (label: string) => <span className="ms-2 rounded-full bg-amber/25 px-2 py-0.5 align-middle text-[0.8125rem] font-medium text-amber-900">{label}</span>;
const err = (msg: string) => <p role="alert" className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-[0.9375rem] text-ink-2">{msg}</p>;

const icon = (d: ReactNode) => <svg viewBox="0 0 24 24" className="size-6 lg:size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const KINDS = {
  reported: { tint: "bg-[#fde3d6]", fg: "text-brick", svg: icon(<><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" /><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12" /></>) },
  progress: { tint: "bg-[#d9e9f7]", fg: "text-st-progress", svg: icon(<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4Z" />) },
  resolved: { tint: "bg-[#d8f0df]", fg: "text-st-done", svg: icon(<><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z" /><path d="m9 12 2 2 4-4" /></>) },
} as const;

/**
 * "Your area at a glance" as one progress scoreboard (owner's design sheet, option 1): a header with the area chip and the data
 * window, one card with reported / in progress / resolved side by side (each opens the area page), a segmented bar, and the
 * update line with the definition link (F.7 rule). Groups under five are never shown as a number, and the bar appears only when all
 * three are shown, so it can never hint at a hidden count. The bar splits the reported total into in progress, resolved and the rest.
 */
export function HomeSnapshot({ t, lang, snap, areaName, sample }: { t: Dict; lang: Lang; snap: Loaded<Snapshot>; areaName: string; sample: boolean }) {
  return (
    <section aria-labelledby="home-snap" className="space-y-3 lg:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 id="home-snap" className={h2}>{t.hvSnapTitle}</h2>
          <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line/40 bg-white px-3 text-[0.9375rem] font-medium text-foreground">
            <svg aria-hidden viewBox="0 0 24 24" className="size-4 text-brick" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
            {areaName}
            {sample && sampleChip(t.capSample)}
          </span>
        </div>
        {snap.ok && (
          <p className="inline-flex items-center gap-1.5 text-[0.9375rem] text-muted">
            {t.hmScData} {fillNum(t.hvSnapPeriod, { n: snap.data.days }, lang)}
            <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
          </p>
        )}
      </div>
      {!snap.ok ? err(t.hvSnapError) : (() => {
        const rows = [["reported", t.hvSnapReported, snap.data.reported], ["progress", t.hvSnapProgress, snap.data.inProgress], ["resolved", t.hvSnapResolved, snap.data.resolved]] as const;
        const shown = rows.map(([, , n]) => shownCount(n));
        const all = shown.every((n) => n !== null);
        const [total, prog, done] = shown.map((n) => n ?? 0);
        const rest = Math.max(0, total - prog - done);
        const pct = (n: number) => `${(n / Math.max(1, total)) * 100}%`;
        return (
          <div className="jk-card p-3 sm:p-4 lg:p-6">
            <ul className="grid grid-cols-3 divide-x divide-slate-200">
              {rows.map(([kind, label], i) => {
                const k = KINDS[kind];
                const n = shown[i];
                const lead = i === 0;
                const num = (
                  <span className={`block font-heading font-bold leading-none ${k.fg} ${n === null ? "text-[0.9375rem] leading-snug" : lead ? "text-[1.75rem] sm:text-4xl lg:text-5xl" : "text-2xl sm:text-3xl lg:text-4xl"}`}>
                    {n === null ? t.hvSnapFew : fillNum(t.hmScUnit, { n }, lang)}
                  </span>
                );
                const text = <span className="block text-[0.875rem] font-medium leading-snug text-ink-2 sm:text-[0.9375rem] lg:text-[1.0625rem]">{label}</span>;
                return (
                  <li key={kind} className="min-w-0">
                    <Link href="/area" className="group flex h-full flex-col items-center gap-2 rounded-xl px-1.5 py-2 text-center transition-colors hover:bg-slate-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic sm:px-3 lg:flex-row lg:gap-4 lg:px-6 lg:py-3 lg:text-start">
                      <span aria-hidden className={`flex size-12 shrink-0 items-center justify-center rounded-full lg:size-16 ${k.tint} ${k.fg}`}>{k.svg}</span>
                      <span className="min-w-0 flex-1 space-y-1">{lead ? <>{num}{text}</> : <>{text}{num}</>}</span>
                      <span aria-hidden className="hidden text-2xl leading-none text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none lg:block rtl:rotate-180">›</span>
                      <span className="sr-only">{t.hmScOpen}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {all && total > 0 && (
              <div className="mt-4 space-y-2 lg:mt-5">
                <div role="img" aria-label={fillNum(t.hmScBarSr, { n: total, p: prog, d: done, w: rest }, lang)} className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-slate-200">
                  {rest > 0 && <span className="h-full bg-[#ec8a6c]" style={{ width: pct(rest) }} />}
                  {prog > 0 && <span className="h-full bg-st-progress" style={{ width: pct(prog) }} />}
                  {done > 0 && <span className="h-full bg-st-done" style={{ width: pct(done) }} />}
                </div>
                <p aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-muted">
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#ec8a6c]" />{t.hmScOther}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-st-progress" />{t.hvSnapProgress}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-st-done" />{t.hvSnapResolved}</span>
                </p>
              </div>
            )}
            {!all && <p className="mt-3 text-[0.9375rem] text-muted">{t.hmFewNote}</p>}
            <p className="mt-3 border-t border-slate-200 pt-3 text-[0.9375rem] leading-relaxed text-muted lg:mt-4">
              <span aria-hidden className="me-1.5 inline-block size-2.5 rounded-full bg-st-done align-middle" />
              {t.mxUpdated}: {fmtDate(snap.data.to, lang)} · {t.mxPeriod}: {fmtDay(snap.data.from, lang)} – {fmtDay(snap.data.to, lang)} ·{" "}
              <Link href={metricHref("area")} className={link}>{t.mxHow}</Link>
            </p>
          </div>
        );
      })()}
    </section>
  );
}

export function PopularIdeas({ t, lang, ideas }: { t: Dict; lang: Lang; ideas: Loaded<HomeIdea[]> }) {
  return (
    <section aria-labelledby="home-ideas" className="space-y-3">
      <h2 id="home-ideas" className={h2}>{t.hvIdeasTitle}</h2>
      {!ideas.ok ? err(t.hvIdeasError) : ideas.data.length === 0 ? <p className="jk-card jk-body p-4 text-ink-2">{t.hvIdeasEmpty}</p> : (
        <ul className="jk-card divide-y divide-slate-100 px-4">
          {ideas.data.map((i) => (
            <li key={i.ref} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0 break-words text-[1.0625rem] font-medium text-foreground">{i.title}{i.is_demo && sampleChip(t.capSample)}</span>
              <span className="shrink-0 rounded-full bg-[#ddf1e3] px-3 py-1 text-[0.9375rem] font-medium text-ink">{fillNum(t.hvIdeasSupport, { n: i.support_count }, lang)}</span>
            </li>
          ))}
        </ul>
      )}
      <Link href="/ideas" className={link}>{t.hvIdeasAll}</Link>
    </section>
  );
}

/** The verified representative of the chosen area, with the verification date and the source host; none published says so. */
export function AreaRepCard({ t, lang, rep, areaName }: { t: Dict; lang: Lang; rep: Loaded<HomeRep | null>; areaName: string }) {
  const host = rep.ok && rep.data ? sourceHost(rep.data.source_url) : null;
  return (
    <section aria-labelledby="home-rep" className="jk-card flex items-start gap-4 p-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img loading="lazy" decoding="async" src="/illustrations/spot-find-mp.svg" alt="" className="size-20 shrink-0 rounded-2xl bg-cream p-1" />
      <div className="min-w-0 space-y-1">
        <h2 id="home-rep" className="jk-h2">{t.homeRepTitle}</h2>
        <p className="text-[0.9375rem] text-muted">{areaName}</p>
        {!rep.ok ? <p role="alert" className="text-[0.9375rem] text-ink-2">{t.hvRepError}</p> : !rep.data ? <p className="text-[0.9375rem] leading-relaxed text-ink-2">{t.hvRepNone}</p> : (
          <>
            <p className="break-words text-[1.0625rem] font-medium text-foreground">{lang === "bn" ? rep.data.full_name_bn || rep.data.full_name : rep.data.full_name}{rep.data.is_demo && sampleChip(t.capSample)}</p>
            {rep.data.office_title && <p className="text-[0.9375rem] text-ink-2">{rep.data.office_title}</p>}
            <p className="text-[0.9375rem] text-muted">{t.mpVerified}{rep.data.verified_at && <> · {fillNum(t.mpVerifiedOn, { date: fmtDay(rep.data.verified_at, lang) }, lang)}</>}{host && <> · {t.mpSource}: {host}</>}</p>
            <Link href={`/mp/${rep.data.id}`} className={link}>{t.mpProfile}</Link>
          </>
        )}
        {(!rep.ok || !rep.data) && <Link href="/mp" className={link}>{t.mpFindTitle}</Link>}
      </div>
    </section>
  );
}

/** Polls have no server yet (B5.5): a plain "not switched on" block with nothing to press. Not shown on the redesigned home page. */
export function ActivePolls({ t }: { t: Dict }) {
  return (
    <section aria-labelledby="home-polls" data-planned className="space-y-1 rounded-2xl border border-dashed border-line bg-slate-50 p-4">
      <h2 id="home-polls" className="text-lg font-semibold text-slate-800">{t.hvPollsTitle} <span className="ms-1 rounded-full border border-line/50 px-2 py-0.5 align-middle text-xs font-medium text-muted"><span aria-hidden>○ </span>{t.capPlanned}</span></h2>
      <p className="text-muted">{t.plPlannedBody}</p>
    </section>
  );
}

/** Pages that are not in the phone tab bar: projects, ask, find your MP, polls, help. On phones this list is the only way to them. */
export function ExploreLinks({ t }: { t: Dict }) {
  const items = [...primaryNav().filter((i) => !["navHome", "navArea", "navIdeas"].includes(i.key)), ...moreNav().filter((i) => i.key !== "navTerms" && i.key !== "navAbout")];
  return (
    <nav aria-labelledby="home-more" className="space-y-3">
      <h2 id="home-more" className="jk-h2">{t.hvMoreTitle}</h2>
      <ul className="flex flex-wrap gap-2">
        <li><Link href="/themes" className="inline-flex min-h-11 items-center rounded-full border border-civic/30 bg-white px-4 text-[0.9375rem] font-medium text-civic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.tuThemesLink}</Link></li>
        {items.map((i) => <li key={i.href}><Link href={i.href} className="inline-flex min-h-11 items-center rounded-full border border-civic/30 bg-white px-4 text-[0.9375rem] font-medium text-civic hover:bg-civic/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t[i.key]}</Link></li>)}
      </ul>
    </nav>
  );
}
