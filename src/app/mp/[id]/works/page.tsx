import Link from "next/link";
import { notFound } from "next/navigation";
import WorksMap from "@/components/mp/WorksMap";
import EmptyState from "@/components/ui/EmptyState";
import { FLAGS_NT } from "@/lib/flags-nt";
import { fillNum, fmtDay } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";
import { readMpWorks } from "@/lib/mp-works-read";
import { byMonth, isLate, tabOf, TABS, worksOf } from "@/lib/mp-works-view";
import { safeHref } from "@/lib/safe";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("navFindMp");

export const dynamic = "force-dynamic";
const link = "inline-flex min-h-11 items-center text-civic underline";

export default async function MpWorksPage({ params, searchParams }: PageProps<"/mp/[id]/works">) {
  if (!FLAGS_NT.mpWorks) notFound();
  const { id } = await params;
  const tab = tabOf((await searchParams).tab);
  const lang = await getLang();
  const t = dict[lang];
  const read = await readMpWorks(id);
  if (read.kind !== "ok") return <EmptyState title={read.kind === "planned" ? t.mpwPlanned : t.mpwError} />;
  if (!read.data) notFound();
  const { works, steps } = read.data;
  const today = new Date().toISOString().slice(0, 10);
  const list = worksOf(works, tab);
  const places = list.flatMap((w) => (w.lat != null && w.lng != null ? [{ title: w.title, lat: Number(w.lat), lng: Number(w.lng) }] : []));
  const soon = byMonth(works.upcoming_events, steps, today);
  const tabLabel = { ongoing: t.mpwOngoing, upcoming: t.mpwUpcoming, done: t.mpwDone, map: t.mpwMap };
  const monthName = (m: string) => new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));

  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{fillNum(t.mpwTitle, { name: lang === "bn" ? read.data.name_bn : read.data.name_en }, lang)}</h1>
      <nav aria-label={t.mpwTabs} className="flex flex-wrap gap-4">
        {TABS.map((x) => <Link key={x} href={`/mp/${encodeURIComponent(id)}/works?tab=${x}`} aria-current={x === tab ? "page" : undefined} className={`${link} ${x === tab ? "font-bold" : ""}`}>{tabLabel[x]}</Link>)}
      </nav>
      {tab === "map" ? (
        places.length ? (<><p className="text-sm text-muted">{t.mpwApprox}</p><WorksMap places={places} label={t.mpwMapLabel} /></>) : <p className="text-muted">{t.mpwNoPlaces}</p>
      ) : list.length === 0 ? <EmptyState title={t.mpwEmpty} /> : (
        <ul className="space-y-3">
          {list.map((w) => {
            const src = safeHref(w.source_url);
            const mine = steps.filter((s) => s.project_ref === w.ref);
            const by = lang === "bn" ? w.implementing_body_name_bn : w.implementing_body_name_en;
            return (
              <li key={w.ref} className="rounded-lg border border-line p-3">
                <h2 className="jk-h3 break-words">{w.title}</h2>
                {w.is_demo && <p className="text-sm font-medium">{t.mpwSample}</p>}
                <ul className="text-sm">
                  {w.location_text && <li className="break-words">{w.location_text}</li>}
                  {tab === "upcoming" && w.start_date && <li>{t.mpwStart} {fmtDay(w.start_date, lang)}</li>}
                  {w.expected_end_date && <li>{t.mpwEnd} {fmtDay(w.expected_end_date, lang)}</li>}
                  {by && <li>{t.mpwBy} {by}</li>}
                  {src && <li><a href={src} target="_blank" rel="noopener noreferrer" className="text-civic underline">{t.mpwSource}</a>{w.source_checked_at && <span className="text-muted"> · {t.mpwChecked} {fmtDay(w.source_checked_at, lang)}</span>}</li>}
                </ul>
                {mine.length > 0 && (
                  <>
                    <h3 className="mt-2 text-sm font-semibold">{t.mpwSteps}</h3>
                    <ol className="border-l-2 border-line pl-3 text-sm">
                      {mine.map((s) => (
                        <li key={s.id} className="py-1">
                          {s.title}{s.due_date && <span className="text-muted"> · {fmtDay(s.due_date, lang)}</span>}
                          <span className="font-medium"> · {isLate(s, today) ? t.mpwLate : s.status === "done" ? t.mpwStepDone : t.mpwStepWait}</span>
                          {s.note && <span className="block text-muted">{s.note}</span>}
                        </li>
                      ))}
                    </ol>
                  </>
                )}
                <Link href={`/projects/${encodeURIComponent(w.ref)}`} className={link}>{t.pjOpen}</Link>
              </li>
            );
          })}
        </ul>
      )}
      {soon.length > 0 && (
        <section aria-label={t.mpwSoon} className="space-y-2">
          <h2 className="jk-h2">{t.mpwSoon}</h2>
          {soon.map((m) => (
            <div key={m.month}>
              <h3 className="font-semibold">{monthName(m.month)}</h3>
              <ul className="text-sm">
                {m.items.map((x, i) => <li key={i} className="py-1">{fmtDay(x.day, lang)} · {x.title}{x.cancelled && <span className="font-medium"> · {t.mpwCancelled}</span>}{x.note && <span className="block text-muted">{x.note}</span>}</li>)}
              </ul>
            </div>
          ))}
        </section>
      )}
      {works.upcoming_events.some((e) => e.status === "published") && (
        <ul>
          {works.upcoming_events.filter((e) => e.status === "published").slice(0, 5).map((e) => <li key={e.ref}><Link href={`/live/${encodeURIComponent(e.ref)}`} className={link}>{t.lqOpen}: {e.title}</Link></li>)}
        </ul>
      )}
      {works.constituencies[0] && works.upcoming_events.length > 0 && <p><a href={`/api/v1/area-events/ics?constituency=${encodeURIComponent(works.constituencies[0])}`} className={link}>{t.mpwCalendar}</a></p>}
    </div>
  );
}
