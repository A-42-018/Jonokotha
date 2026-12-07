import Link from "next/link";
import type { ReactNode } from "react";
import { cx, focusRing } from "@/components/ui/cx";
import { fillNum, fmtAgo, fmtNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import type { MyReport, StatusFilter } from "@/lib/my-reports";
import type { OfficeToday, StaffAction } from "@/lib/profile-data";
import { ReportsTab } from "./CitizenPanel";

export const STAFF_TABS = ["recent", "mine"] as const;
export type StaffTab = (typeof STAFF_TABS)[number];

/** "2 hours ago" for the last day, then the day-based wording the rest of the app uses. */
function since(iso: string, now: number, t: Dict, lang: Lang) {
  const mins = Math.floor((now - Date.parse(iso)) / 60_000);
  if (mins < 1) return t.pfJustNow;
  if (mins < 60) return fillNum(t.pfMinAgo, { n: mins }, lang);
  if (mins < 24 * 60) return fillNum(t.pfHourAgo, { n: Math.floor(mins / 60) }, lang);
  return fmtAgo(iso, now, lang);
}

const ICONS: Record<string, ReactNode> = {
  forward: <path d="M14 5l7 7-7 7M21 12H9a6 6 0 0 0-6 6v1" />,
  reply: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
  done: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  other: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 2" /></>,
};
const iconFor = (s: StaffAction["toStatus"]) =>
  s === "referred_to_authority" || s === "assigned" ? ICONS.forward
  : s === "acknowledged" || s === "needs_information" || s === "under_review" ? ICONS.reply
  : s === "resolved" || s === "closed" ? ICONS.done : ICONS.other;

/** Today's three counts. A count that could not be read says so; it is never shown as zero. */
function Tile({ value, label, tone, lang, t }: { value: number | null; label: string; tone: string; lang: Lang; t: Dict }) {
  return (
    <div className={cx("jk-pf-tile flex flex-col items-center justify-center rounded-2xl px-3 py-5 text-center", tone)}>
      <span className="font-heading text-4xl font-bold leading-none">{value === null ? "–" : fmtNum(value, lang)}</span>
      <span className="mt-2 font-medium">{label}</span>
      {value === null && <span className="text-xs">{t.pfNoNumber}</span>}
    </div>
  );
}

/** The office staff member's main column: today's office summary and their own recent work, with their personal reports in a second tab. */
export default function StaffPanel({ today, hasOffice, actions, tab, reports, reportsFailed, filter, page, t, lang, now }: {
  today: OfficeToday; hasOffice: boolean; actions: StaffAction[] | null; tab: StaffTab;
  reports: MyReport[]; reportsFailed: boolean; filter: StatusFilter; page: number; t: Dict; lang: Lang; now: number;
}) {
  const owSt = (s: string) => (t[`owSt_${s}` as keyof Dict] as string | undefined) ?? t.pfActionOther;
  return (
    <div className="min-w-0 space-y-4">
      <h1 className="sr-only">{t.meTitle}</h1>
      <section aria-labelledby="pf-today" className="jk-card space-y-4 p-4 sm:p-6">
        <h2 id="pf-today" className="font-heading text-2xl font-bold text-brand-deep">{t.pfTodayTitle}</h2>
        {hasOffice ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Tile value={today.newToday} label={t.pfNewToday} tone="bg-[#cfe0fb] text-[#123a6b]" lang={lang} t={t} />
              <Tile value={today.waitingOver3} label={t.pfOver3} tone="bg-[#f6b3a3] text-[#5a1608]" lang={lang} t={t} />
              <Tile value={today.withAgency} label={t.pfWithAgency} tone="bg-[#fbdc95] text-[#4a3300]" lang={lang} t={t} />
            </div>
            <p className="text-sm text-muted">{t.pfTodayNote}</p>
          </>
        ) : <p className="text-ink-2">{t.pfNoOffice}</p>}
      </section>

      <section id="activity" aria-labelledby="pf-recent" className="jk-card space-y-3 p-4 sm:p-6">
        <h2 id="pf-recent" className="font-heading text-2xl font-bold text-brand-deep">{t.pfRecentTitle}</h2>
        <nav aria-label={t.pfTabsAria} className="-mx-1 overflow-x-auto px-1">
          <ul className="flex min-w-max gap-1 border-b border-line/25">
            {([["recent", t.pfTabRecent, "/me"], ["mine", `${t.pfMyPersonal}${reportsFailed ? "" : ` (${fmtNum(reports.length, lang)})`}`, "/me?tab=mine#activity"]] as const).map(([id, label, href]) => (
              <li key={id}>
                <Link href={href} aria-current={tab === id ? "page" : undefined}
                  className={cx("-mb-px inline-flex min-h-11 items-center whitespace-nowrap border-b-[3px] px-3 font-semibold",
                    tab === id ? "border-brand-deep text-brand-deep jk-pf-tab-on" : "border-transparent text-ink-2 hover:text-foreground", focusRing)}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {tab === "recent" ? (
          !actions ? <p role="alert" className="text-danger">{t.pfLoadFail}</p>
          : actions.length === 0 ? <p className="py-2 text-ink-2">{t.pfRecentNone}</p>
          : (
            <ul className="divide-y divide-line/20">
              {actions.map((a, i) => (
                <li key={i} className="flex items-center gap-3 py-3">
                  <span aria-hidden className="jk-pf-ico grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 text-ink-2">
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{iconFor(a.toStatus)}</svg>
                  </span>
                  <Link href={`/office/${a.ref}`} className={cx("min-w-0 flex-1 break-words font-medium hover:underline", focusRing)}>
                    {a.ref} — {a.toStatus ? owSt(a.toStatus) : t.pfActionOther}
                  </Link>
                  <time dateTime={a.at} className="shrink-0 text-sm text-muted">{since(a.at, now, t, lang)}</time>
                </li>
              ))}
            </ul>
          )
        ) : (
          reportsFailed ? <p role="alert" className="text-danger">{t.pfLoadFail}</p>
          : <ReportsTab reports={reports} filter={filter} page={page} t={t} lang={lang} extra={{ tab: "mine" }} />
        )}
      </section>
    </div>
  );
}
