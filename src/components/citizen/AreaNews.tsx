import Link from "next/link";
import StatusChip from "@/components/ui/StatusChip";
import { TINT } from "@/components/citizen/CategoryGrid";
import { fmtAgo } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import type { CaseRecord } from "@/lib/types";

/**
 * Home news for visitors who are not signed in (the signed-in feed is FollowedFeed, from GET /me/feed): the area's three latest
 * real reports as cards (owner's reference): category chip and status on top, the title, then place and relative time.
 * A short line below points to the personal feed. Real reports only.
 */
export default function AreaNews({ t, lang, cases, failed, now }: { t: Dict; lang: Lang; cases: CaseRecord[]; failed: boolean; now: number }) {
  return (
    <section aria-labelledby="home-news" className="space-y-3 lg:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="home-news" className="text-[1.375rem] font-semibold leading-snug text-foreground lg:text-[1.75rem]">{t.rfNewsTitle}</h2>
        <Link href="/area" className="group inline-flex min-h-11 items-center gap-1.5 font-semibold text-civic hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
          {t.rfNewsAll}<span aria-hidden className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180">→</span>
        </Link>
      </div>
      {failed ? (
        <p role="alert" className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-[0.9375rem]">{t.rfNewsError}</p>
      ) : cases.length === 0 ? (
        <p className="jk-card jk-body p-4 text-ink-2">{t.rfNewsEmptyReal}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {cases.slice(0, 3).map((c, i) => (
            <li key={c.ref} className={i === 2 ? "md:max-lg:hidden" : undefined}>
              <Link href={`/issue/${c.ref}`} className="jk-card group flex h-full flex-col gap-3 p-4 transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_0_0_2px_var(--color-civic)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic motion-reduce:transition-none motion-reduce:hover:translate-y-0 lg:p-6">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full px-3 py-1 text-sm font-medium text-ink ${TINT[c.category]}`}>{t.cats[c.category]}</span>
                  <StatusChip status={c.status} label={t.statuses[c.status]} />
                </span>
                <span className="line-clamp-3 text-[1.125rem] font-bold leading-snug text-foreground lg:text-[1.3125rem]">{c.title}</span>
                <span className="mt-auto flex items-start gap-1.5 text-[0.9375rem] text-muted">
                  <svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
                  <span>{c.area && `${c.area} · `}{fmtAgo(c.timeline.at(-1)?.at ?? c.createdAt, now, lang)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="flex flex-wrap items-center gap-x-2 text-[0.9375rem] text-ink-2">
        {t.fdNeedsSignIn}
        <Link href={`/login?need=1&next=${encodeURIComponent("/")}`} className="inline-flex min-h-11 items-center font-semibold text-civic underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.signIn}</Link>
      </p>
    </section>
  );
}
