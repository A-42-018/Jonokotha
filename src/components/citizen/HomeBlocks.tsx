import Link from "next/link";
import type { ReactNode } from "react";
import { fillNum, fmtDate, fmtDay, fmtNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { shownCount, type HomeIdea, type HomeRep, type Loaded, type Snapshot } from "@/lib/home-data";
import { metricHref } from "@/lib/metrics";
import { moreNav, primaryNav } from "@/lib/nav-items";
import { repPhotoUrl, sourceHost } from "@/lib/mp-api";

/* Server components only: the home page's first-load JavaScript budget is nearly used up, so nothing here may be a client component. */

const h2 = "text-[1.375rem] font-semibold leading-snug text-foreground lg:text-[1.75rem]";
const link = "inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";
const err = (msg: string) => <p role="alert" className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-[0.9375rem] text-ink-2">{msg}</p>;

const icon = (d: ReactNode) => <svg viewBox="0 0 24 24" className="size-6 lg:size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const KINDS = {
  reported: { tint: "bg-[#fde3d6]", fg: "text-brick", svg: icon(<><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" /><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12" /></>) },
  progress: { tint: "bg-[#d9e9f7]", fg: "text-st-progress", svg: icon(<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4Z" />) },
  resolved: { tint: "bg-[#d8f0df]", fg: "text-st-done", svg: icon(<><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z" /><path d="m9 12 2 2 4-4" /></>) },
} as const;

/**
 * The all-time "problems solved" number (improvement plan row 6) with a link to the before/after proof on /results.
 * Below five it says "very few so far" instead of a number, the same small-group rule as the snapshot.
 */
export function SolvedCounter({ t, lang, solved }: { t: Dict; lang: Lang; solved: Loaded<number> }) {
  if (!solved.ok) return null;
  const n = shownCount(solved.data);
  return (
    <section aria-labelledby="home-solved" className="jk-card flex flex-wrap items-center gap-x-5 gap-y-2 p-4 lg:p-6">
      <span aria-hidden className={`flex size-11 items-center justify-center rounded-full ${KINDS.resolved.tint} ${KINDS.resolved.fg}`}>{KINDS.resolved.svg}</span>
      {/* basis: on a phone the link moves to its own line instead of squeezing this text to one letter wide */}
      <div className="min-w-0 flex-1 basis-48">
        <h2 id="home-solved" className="text-[1.0625rem] font-medium text-ink-2">{t.hmSolvedTitle}</h2>
        <p className={`font-heading font-bold text-st-done ${n === null ? "text-xl" : "text-3xl lg:text-4xl"}`}>{n === null ? t.rsCountFew : fmtNum(n, lang)}</p>
        <p className="text-[0.9375rem] text-muted">{t.hmSolvedNote}</p>
      </div>
      <Link href="/results" className={link}>{t.hmSolvedLink}</Link>
    </section>
  );
}

/**
 * "Your area at a glance" as one progress scoreboard (owner's design sheet, option 1): a header with the area chip and the data
 * window, one card with reported / in progress / resolved side by side (each opens the area page), a segmented bar, and the
 * update line with the definition link (F.7 rule). Groups under five are never shown as a number, and the bar appears only when all
 * three are shown, so it can never hint at a hidden count. The bar splits the reported total into in progress, resolved and the rest.
 */
export function HomeSnapshot({ t, lang, snap, areaName }: { t: Dict; lang: Lang; snap: Loaded<Snapshot>; areaName: string }) {
  return (
    <section aria-labelledby="home-snap" className="space-y-3 lg:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 id="home-snap" className={h2}>{t.hvSnapTitle}</h2>
          <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line/40 bg-white px-3 text-[0.9375rem] font-medium text-foreground">
            <svg aria-hidden viewBox="0 0 24 24" className="size-4 text-brick" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
            {areaName}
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

/**
 * Popular ideas (owner's reference): a white card with a bulb tile and the section name. With no published idea it invites the
 * first one; otherwise it lists the ideas with their support count. A brick button to share an idea and a link to all ideas follow.
 */
export function PopularIdeas({ t, lang, ideas }: { t: Dict; lang: Lang; ideas: Loaded<HomeIdea[]> }) {
  const empty = ideas.ok && ideas.data.length === 0;
  return (
    <section aria-labelledby="home-ideas" className="jk-card jk-ideas grid gap-4 border border-[#f1d9cf] border-t-[6px] border-t-brick p-5 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:gap-8 lg:rounded-[1.75rem]! lg:p-8">
      <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#fde3da] text-brick lg:size-14">
          <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" /><path d="M4.2 3.7l.8.8M19.8 3.7l-.8.8M2 10h1M21 10h1" /></svg>
        </span>
        <h2 id="home-ideas" className="text-[1.25rem] font-semibold leading-snug text-[#0b3d2e] lg:text-[1.5rem]">{t.hvIdeasTitle}</h2>
      </div>
      {!ideas.ok ? err(t.hvIdeasError) : empty ? (
        <div className="space-y-2">
          <p className="text-balance text-[1.625rem] font-bold leading-tight text-[#0b3d2e] lg:text-[2.25rem]">{t.hmIdeaFirst}</p>
          <p className="max-w-md text-pretty text-[1.0625rem] leading-relaxed text-ink-2 lg:text-lg">{t.hvIdeasEmpty} {t.hmIdeaFirstBody}</p>
        </div>
      ) : (
        <ol className="space-y-2.5">
          {ideas.data.map((i, n) => (
            <li key={i.ref} className="jk-idea-row flex items-center gap-3 rounded-xl border border-slate-200 bg-[#fcfaf5] py-1.5 pe-2 ps-2.5 transition-colors hover:border-brick/50">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[#fde3da] text-[0.9375rem] font-semibold text-brick">{fmtNum(n + 1, lang)}</span>
              <Link href={`/ideas/${encodeURIComponent(i.ref)}`} className="min-h-11 min-w-0 flex-1 content-center break-words text-[1.0625rem] font-medium text-foreground hover:text-civic hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{i.title}</Link>
              <span className="shrink-0 rounded-full bg-[#ddf1e3] px-3 py-1 text-[0.9375rem] font-medium text-ink">{fillNum(t.hvIdeasSupport, { n: i.support_count }, lang)}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
        <Link href="/ideas/new" className="group inline-flex min-h-12 items-center gap-2 rounded-xl bg-brick px-5 font-semibold text-white jk-cta transition-colors hover:bg-brick-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brick">
          {t.hmIdeaGo}<span aria-hidden className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none">→</span>
        </Link>
        <Link href="/ideas" className="inline-flex min-h-11 items-center font-semibold text-[#0b3d2e] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.hvIdeasAll}</Link>
      </div>
      </div>
      {/* The team's picture of neighbours planning together; decoration only. */}
      <div className="jk-idea-art rounded-2xl border border-[#f1d9cf] bg-[#fff8f3] p-3 lg:p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/illustrations/home/ideas.webp" alt="" width={1120} height={630} loading="lazy" decoding="async" className="mx-auto h-auto w-full max-w-md lg:max-w-xl" />
      </div>
    </section>
  );
}

/**
 * The verified representative of the chosen area (owner's reference): a wide card with a green top band, a round avatar, the area
 * chip and title, then the name, verification date and source host, and one green button. No photo is shown: the avatar is a plain
 * person icon, never a made-up face. None published says so and the button finds your MP instead.
 */
export function AreaRepCard({ t, lang, rep, areaName }: { t: Dict; lang: Lang; rep: Loaded<HomeRep | null>; areaName: string }) {
  const host = rep.ok && rep.data ? sourceHost(rep.data.source_url) : null;
  // The official photo copied from the parliament profile when we hold one (as on the MP pages); otherwise a plain person icon, never a made-up face.
  const photo = rep.ok && rep.data ? repPhotoUrl(rep.data.photo_path) : null;
  const name = rep.ok && rep.data ? (lang === "bn" ? rep.data.full_name_bn || rep.data.full_name : rep.data.full_name) : null;
  // The stored title is English; on the Bangla page the usual title is shown in Bangla, any other title as stored.
  const role = rep.ok && rep.data?.office_title ? (/^member of parliament$/i.test(rep.data.office_title.trim()) ? t.hmRepMp : lang === "en" ? rep.data.office_title : null) : null;
  const btn = "jk-cta jk-cta-green group mt-2 inline-flex min-h-12 w-fit items-center gap-2 rounded-xl bg-civic px-5 font-semibold text-white transition-colors hover:bg-civic-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic";
  const arrow = <span aria-hidden className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180">→</span>;
  return (
    <section aria-labelledby="home-rep" className="jk-card jk-rep flex flex-col gap-4 border-t-[6px] border-t-civic p-5 sm:flex-row sm:items-center sm:gap-6 lg:p-8">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt={name ?? ""} width={96} height={96} loading="lazy" decoding="async" className="size-20 shrink-0 rounded-full bg-[#e3efe6] object-cover object-top ring-4 ring-civic/70 ring-offset-4 ring-offset-[var(--jk-rep-bg)] lg:size-24" />
      ) : (
        <span aria-hidden className="flex size-20 shrink-0 items-center justify-center rounded-full bg-[#e3efe6] text-civic ring-4 ring-civic/70 ring-offset-4 ring-offset-[var(--jk-rep-bg)] lg:size-24">
          <svg viewBox="0 0 24 24" className="size-10 lg:size-12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
        </span>
      )}
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="rounded-full bg-[#ebe2cf] px-3 py-1 text-sm font-medium text-ink">{areaName}</span>
          <h2 id="home-rep" className="text-[1.375rem] font-bold leading-snug text-foreground lg:text-[1.75rem]">{t.homeRepTitle}</h2>
        </div>
        {!rep.ok ? <p role="alert" className="text-[1rem] text-ink-2 lg:text-lg">{t.hvRepError}</p> : !rep.data ? <p className="text-[1rem] leading-relaxed text-ink-2 lg:text-lg">{t.hvRepNone}</p> : (
          <>
            <p className="break-words text-[1.125rem] font-semibold text-foreground lg:text-xl">{name}</p>
            {role && <p className="text-[0.9375rem] text-ink-2">{role}</p>}
            <p className="text-[0.9375rem] text-muted">{t.mpVerified}{rep.data.verified_at && <> · {fillNum(t.mpVerifiedOn, { date: fmtDay(rep.data.verified_at, lang) }, lang)}</>}{host && <> · {t.mpSource}: {host}</>}{photo && <> · {t.mpPhotoCredit}</>}</p>
            <Link href={`/mp/${rep.data.id}`} className={btn}>{t.mpProfile}{arrow}</Link>
          </>
        )}
        {(!rep.ok || !rep.data) && <Link href="/mp" className={btn}>{t.mpFindTitle}{arrow}</Link>}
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

/* A small icon per explore link (decoration only); unknown links get a plain dot. */
const exploreIcon = (href: string) => {
  const d: Record<string, ReactNode> = {
    "/themes": <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
    "/projects": <><path d="M4 21V9l5-3v15M9 21V4l6 3v14M15 21V10l5 2v9" /></>,
    "/ask": <><path d="M4 5h16v11H9l-5 4Z" /><path d="M8 9h8M8 12h5" /></>,
    "/mp": <><circle cx="11" cy="11" r="6" /><path d="m20 20-4.2-4.2" /></>,
    "/polls": <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
    "/help": <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 17h.01" /></>,
  };
  return <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0 text-brick" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d[href] ?? <circle cx="12" cy="12" r="3" />}</svg>;
};

/** Pages that are not in the phone tab bar: projects, ask, find your MP, polls, help, as icon chips in one card. On phones this list is the only way to them. */
export function ExploreLinks({ t }: { t: Dict }) {
  const items = [{ href: "/themes", label: t.tuThemesLink }, ...[...primaryNav().filter((i) => !["navHome", "navArea", "navIdeas"].includes(i.key)), ...moreNav().filter((i) => i.key !== "navTerms" && i.key !== "navAbout")].map((i) => ({ href: i.href, label: t[i.key] }))];
  return (
    <nav aria-labelledby="home-more" className="jk-card h-full space-y-4 p-5 lg:p-7">
      <h2 id="home-more" className="text-[1.375rem] font-bold leading-snug text-foreground lg:text-[1.625rem]">{t.hvMoreTitle}</h2>
      <ul className="flex flex-wrap gap-2.5">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line/35 bg-white px-4 text-[0.9375rem] font-medium text-foreground transition-colors hover:border-civic hover:bg-civic/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
              {exploreIcon(i.href)}{i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
