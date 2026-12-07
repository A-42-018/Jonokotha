import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui/Button";
import { cx, focusRing } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import StatusChip from "@/components/ui/StatusChip";
import { DEMO_PHOTOS } from "@/lib/demoPhotos";
import { fillNum, fmtDate, fmtNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { countByStatus, reportsHref, selectPage, STATUS_FILTERS, type MyReport, type StatusFilter } from "@/lib/my-reports";
import type { FollowItem, IdeaItem, QuestionItem } from "@/lib/profile-data";
import ReportsPager from "./ReportsPager";

export const CITIZEN_TABS = ["reports", "following", "ideas", "questions"] as const;
export type CitizenTab = (typeof CITIZEN_TABS)[number];
export const parseTab = <T extends string>(v: string | string[] | undefined, list: readonly T[]): T => {
  const s = Array.isArray(v) ? v[0] : v;
  return (list as readonly string[]).includes(s ?? "") ? (s as T) : list[0];
};

const IDEA_LABEL: Record<string, keyof Dict> = {
  pending_review: "idSub_moderation", published: "idSub_office_review", under_consideration: "idSub_under_consideration",
  planned: "idSub_planned", declined: "idSub_not_planned", hidden: "askStatus_hidden",
};
const ASK_LABEL: Record<string, keyof Dict> = {
  pending_review: "askStatus_pending_review", open: "askStatus_open", answered: "askStatus_answered", closed: "askStatus_closed", hidden: "askStatus_hidden",
};

function Arrow() {
  return <svg aria-hidden viewBox="0 0 20 20" className="size-4 rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10h12m-5-5 5 5-5 5" /></svg>;
}

/** One row card: thumbnail (optional), title, a muted line, a chip, and a "details" pill. The whole card is the link. */
function RowCard({ href, title, meta, chip, thumb, details }: { href: string; title: string; meta: string; chip?: ReactNode; thumb?: ReactNode; details: string }) {
  return (
    <li className="jk-pf-row relative flex items-center gap-3 rounded-2xl border border-line/25 bg-[#fff] p-3 transition-shadow hover:shadow-md sm:gap-4">
      {thumb}
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="break-words font-heading text-[1.0625rem] font-bold leading-snug sm:text-lg">
          <Link href={href} className={cx("after:absolute after:inset-0 after:rounded-2xl hover:underline underline-offset-2", "focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-civic")}>{title}</Link>
        </h3>
        <p className="text-sm text-ink-2">{meta}</p>
        {chip && <div>{chip}</div>}
      </div>
      <span aria-hidden className="jk-pf-more hidden shrink-0 items-center gap-1 self-center rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-ink-2 sm:inline-flex">{details}<Arrow /></span>
    </li>
  );
}

const Pill = ({ children }: { children: ReactNode }) => <span className="jk-pf-pill inline-flex items-center rounded-full border border-line/30 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-ink-2">{children}</span>;
const Fail = ({ t }: { t: Dict }) => <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-danger">{t.pfLoadFail}</p>;

/** The citizen's main card: four URL-driven tabs (reports, following, ideas, questions to the MP), each a list of cards. */
export default function CitizenPanel({ tab, reports, reportsFailed, filter, page, follows, ideas, questions, t, lang }: {
  tab: CitizenTab; reports: MyReport[]; reportsFailed: boolean; filter: StatusFilter; page: number;
  follows: FollowItem[] | null; ideas: IdeaItem[] | null; questions: QuestionItem[] | null; t: Dict; lang: Lang;
}) {
  const count = (n: number | undefined) => (n === undefined ? "" : ` (${fmtNum(n, lang)})`);
  const tabs: { id: CitizenTab; label: string; n?: number }[] = [
    { id: "reports", label: t.pfTabReports, n: reportsFailed ? undefined : reports.length },
    { id: "following", label: t.pfTabFollowing, n: follows?.length },
    { id: "ideas", label: t.pfTabIdeas, n: ideas?.length },
    { id: "questions", label: t.pfTabQuestions, n: questions?.length },
  ];

  return (
    <section aria-labelledby="pf-title" className="jk-card min-w-0 space-y-4 p-4 sm:p-6">
      <h1 id="pf-title" className="font-heading text-2xl font-bold text-brand-deep sm:text-[1.75rem]">{t.pfCitizenTitle}</h1>
      <nav aria-label={t.pfTabsAria} className="-mx-1 overflow-x-auto px-1">
        <ul className="flex min-w-max gap-1 border-b border-line/25">
          {tabs.map((x) => (
            <li key={x.id}>
              <Link
                href={x.id === "reports" ? "/me" : `/me?tab=${x.id}`}
                aria-current={x.id === tab ? "page" : undefined}
                className={cx(
                  "-mb-px inline-flex min-h-11 items-center whitespace-nowrap border-b-[3px] px-3 font-semibold",
                  x.id === tab ? "border-brand-deep text-brand-deep jk-pf-tab-on" : "border-transparent text-ink-2 hover:text-foreground",
                  focusRing,
                )}
              >
                {x.label}{count(x.n)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === "reports" && (reportsFailed ? <Fail t={t} /> : <ReportsTab reports={reports} filter={filter} page={page} t={t} lang={lang} />)}

      {tab === "following" && (!follows ? <Fail t={t} /> : follows.length === 0 ? (
        <EmptyState title={t.pfFollowNone} body={t.pfFollowHint} action={<Link href="/area" className={buttonClass({ variant: "secondary" })}>{t.navArea}</Link>} />
      ) : (
        <ul className="space-y-3">
          {follows.map((f, i) => {
            const name = typeof f.label === "string" ? f.label : f.label ? (f.label[lang] ?? f.label.bn ?? "") : "";
            const typeLabel = t[`pfType_${f.type}` as keyof Dict] as string | undefined;
            const title = name || (f.type === "category" && f.target ? (t.cats as Record<string, string>)[f.target] ?? f.target : typeLabel ?? "");
            return (
              <RowCard key={i} href={f.href ?? "/me?tab=following"} title={title} details={t.pfDetails}
                meta={[f.type === "issue" ? f.target : null, fmtDate(f.createdAt, lang)].filter(Boolean).join(" • ")}
                chip={typeLabel ? <Pill>{typeLabel}</Pill> : undefined} />
            );
          })}
        </ul>
      ))}

      {tab === "ideas" && (!ideas ? <Fail t={t} /> : ideas.length === 0 ? (
        <EmptyState title={t.pfIdeasNone} action={<Link href="/ideas/new" className={buttonClass()}>{t.pfIdeaNew}</Link>} />
      ) : (
        <ul className="space-y-3">
          {ideas.map((x) => (
            <RowCard key={x.ref} href={`/ideas/${x.ref}`} title={x.title} details={t.pfDetails} meta={`${x.ref} • ${fmtDate(x.createdAt, lang)}`}
              chip={IDEA_LABEL[x.status] ? <Pill>{t[IDEA_LABEL[x.status]] as string}</Pill> : undefined} />
          ))}
        </ul>
      ))}

      {tab === "questions" && (!questions ? <Fail t={t} /> : questions.length === 0 ? (
        <EmptyState title={t.pfQuestionsNone} action={<Link href="/ask" className={buttonClass()}>{t.pfAskNew}</Link>} />
      ) : (
        <ul className="space-y-3">
          {questions.map((x) => (
            <RowCard key={x.ref} href="/ask/inbox" title={x.title} details={t.pfDetails} meta={`${x.ref} • ${fmtDate(x.createdAt, lang)}`}
              chip={ASK_LABEL[x.status] ? <Pill>{t[ASK_LABEL[x.status]] as string}</Pill> : undefined} />
          ))}
        </ul>
      ))}
    </section>
  );
}

export function ReportsTab({ reports, filter, page, t, lang, extra }: { reports: MyReport[]; filter: StatusFilter; page: number; t: Dict; lang: Lang; extra?: Record<string, string> }) {
  if (reports.length === 0) {
    return <EmptyState title={t.mrEmptyTitle} body={t.mrEmptyBody} action={<Link href="/report" className={buttonClass()}>{t.reportCta}</Link>} />;
  }
  const counts = countByStatus(reports);
  const { rows, total, page: current, totalPages } = selectPage(reports, filter, page);
  const label = (f: StatusFilter) => (f === "all" ? t.mrAll : t.statuses[f]);
  return (
    <div className="space-y-4">
      <nav aria-label={t.mrFilterAria}>
        <ul className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => {
            const on = f === filter;
            return (
              <li key={f}>
                <Link
                  href={reportsHref("/me", f, 1, extra)}
                  aria-current={on ? "true" : undefined}
                  aria-label={fillNum(t.mrFilterLabel, { label: label(f), n: counts[f] }, lang)}
                  className={cx(
                    "inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 font-medium",
                    on ? "border-brand-deep bg-brand-deep text-white" : "jk-pf-chip border-line/40 bg-[#fff] text-foreground hover:bg-slate-50",
                    focusRing,
                  )}
                >
                  {label(f)} ({fmtNum(counts[f], lang)})
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {total === 0 ? (
        <EmptyState variant="noResults" title={t.mrNoResultsTitle} body={t.mrNoResultsBody}
          action={<Link href={reportsHref("/me", "all", 1, extra)} className={buttonClass({ variant: "secondary" })}>{t.mrShowAll}</Link>} />
      ) : (
        <>
          <ul aria-label={t.mrListAria} className="space-y-3">
            {rows.map((r) => {
              const photo = DEMO_PHOTOS[r.ref];
              return (
                <RowCard key={r.ref} href={`/issue/${r.ref}`} title={r.title} details={t.pfDetails}
                  meta={`${r.ref} • ${t.cats[r.category]} • ${fmtDate(r.createdAt, lang)}`}
                  chip={<StatusChip status={r.status} label={t.statuses[r.status]} />}
                  thumb={
                    <span className="jk-ar-thumb relative grid aspect-[4/3] w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#eef4ee] sm:w-32">
                      {photo
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={photo.src} alt="" loading="lazy" decoding="async" width={640} height={480} className="absolute inset-0 size-full object-cover" />
                        // eslint-disable-next-line @next/next/no-img-element
                        : <img src={`/illustrations/home/cat-${r.category}.webp`} alt="" loading="lazy" decoding="async" className="size-14 object-contain sm:size-20" />}
                    </span>
                  } />
              );
            })}
          </ul>
          <ReportsPager page={current} totalPages={totalPages} base="/me" filter={filter} extra={extra} lang={lang} />
        </>
      )}
    </div>
  );
}
