import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import QueuedReports from "@/components/offline/QueuedReports";
import CitizenPanel, { CITIZEN_TABS, parseTab } from "@/components/me/CitizenPanel";
import ProfileCard, { type ProfileMenuItem } from "@/components/me/ProfileCard";
import StaffPanel, { STAFF_TABS } from "@/components/me/StaffPanel";
import Card from "@/components/ui/Card";
import { fill } from "@/components/ui/cx";
import { dict, getLang } from "@/lib/i18n";
import { getArea } from "@/lib/constituency-server";
import { demoMyReports } from "@/lib/demo/home";
import { demoOn } from "@/lib/demo-mode-server";
import { fmtNum } from "@/lib/format";
import { listMyReports, parseFilter, parsePage, withWorkStage, type MyReport } from "@/lib/my-reports";
import { workOrdersOn } from "@/lib/work-orders-flag";
import { myFollows, myIdeas, myQuestionList, myRecentActions, officeArea, officeToday, supportTotal } from "@/lib/profile-data";
import { currentUser } from "@/lib/supabase/server";
import { accountAvatar, accountLabel } from "@/lib/accountLabel";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("meTitle");

const PIN = <svg aria-hidden viewBox="0 0 20 20" className="size-3.5" fill="currentColor"><path d="M10 2a6 6 0 0 0-6 6c0 4.4 6 10 6 10s6-5.6 6-10a6 6 0 0 0-6-6Zm0 8.2A2.2 2.2 0 1 1 10 5.8a2.2 2.2 0 0 1 0 4.4Z" /></svg>;
const chip = "inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium";
/** Request time for "2 hours ago" labels: a server page renders once per request. */
const clock = () => Date.now();
const back = "inline-flex min-h-11 items-center gap-1.5 font-medium text-ink-2 hover:underline focus-visible:outline-2 focus-visible:outline-civic";

/** Profile page. Citizens see their reports, follows, ideas and questions; office staff see today's office summary and their own recent work. */
export default async function Me({ searchParams }: PageProps<"/me">) {
  const lang = await getLang();
  const t = dict[lang];
  const sp = await searchParams;
  const now = clock();
  const cu = await currentUser().catch(() => null);   // Supabase not configured: signed out
  const user = cu?.user ?? null;

  if ((!cu || !user) && (await demoOn())) {
    return (
      <div className="mx-auto max-w-[62rem] space-y-4">
        <h1 className="jk-h1">{t.meTitle}</h1>
        <CitizenPanel tab={parseTab(sp.tab, CITIZEN_TABS)} reports={demoMyReports(lang)} reportsFailed={false} filter={parseFilter(sp.status)} page={parsePage(sp.page)} follows={[]} ideas={[]} questions={[]} t={t} lang={lang} />
      </div>
    );
  }

  if (!cu || !user) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="jk-h1">{t.meTitle}</h1>
        <Card title={t.account}>
          <div className="space-y-3">
            <p className="text-muted">{t.meSignedOut}</p>
            <Link href="/login?next=%2Fme" className={buttonClass()}>{t.signIn}</Link>
          </div>
        </Card>
        <QueuedReports />
      </div>
    );
  }

  const { sb, isStaff, role, actor } = cu;
  const label = accountLabel(user, t.account) ?? t.account;
  const meta = user.user_metadata ?? {};
  const name = (typeof meta.full_name === "string" && meta.full_name.trim()) || (typeof meta.name === "string" && meta.name.trim()) || label;
  const email = user.email ?? null;
  const avatar = accountAvatar(user);
  const filter = parseFilter(sp.status);
  const page = parsePage(sp.page);

  // Every read that does not need the list of reports starts now, so the page waits for the slowest one instead of the sum of them
  // (each is a trip to the database; the list of reports used to go first and the rest followed one step behind it).
  const staffParts = isStaff ? Promise.all([officeArea(sb, actor), officeToday(sb, actor, now), myRecentActions(sb, user.id)]) : null;
  const citizenParts = isStaff ? null : Promise.all([getArea(), myFollows(sb, user.id), myIdeas(sb, user.id), myQuestionList(sb, user.id)]);
  let reports: MyReport[] = [];
  let reportsFailed = false;
  try { reports = await listMyReports(sb, user.id); } catch { reportsFailed = true; }
  // The "me too" total and the work stage both need the references of the reports, and do not need each other.
  const supportPart = isStaff ? null : supportTotal(sb, reports.map((r) => r.ref));
  if (await workOrdersOn(sb)) reports = await withWorkStage(sb, reports);
  const signOut = { label: t.signOut, busy: t.signingOut };

  if (isStaff) {
    // A publisher without an office role works in the publishing pages, not the office.
    const publisherOnly = role !== "admin" && !actor?.offices.length && !!actor?.gov?.length;
    const workHref = publisherOnly ? "/publish" : "/office";
    const tab = parseTab(sp.tab, STAFF_TABS);
    const [office, today, actions] = await staffParts!;
    const menu: ProfileMenuItem[] = [
      { href: "/me", label: t.pfOfficeActivity, active: tab === "recent" },
      { href: "/me?tab=mine#activity", label: `${t.pfMyPersonal}${reportsFailed ? "" : ` (${fmtNum(reports.length, lang)})`}`, active: tab === "mine" },
      ...(role === "admin" ? [{ href: "/admin", label: t.adTitle }] : []),
      { href: "/settings", label: t.pfSettingsLang },
    ];
    return (
      <div className="jk-pf mx-auto max-w-[62rem] space-y-4">
        <Link href={workHref} className={back}><span aria-hidden className="rtl:rotate-180">←</span>{publisherOnly ? t.rnPublish : t.pfBackOffice}</Link>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-5">
          <ProfileCard
            name={name} email={email} avatar={avatar} menu={menu} menuLabel={t.pfMenuAria} signOut={signOut}
            chips={<>
              <span className={`${chip} jk-pf-role bg-civic text-white`}>{role === "admin" ? t.roleAdmin : t.staffRole}</span>
              {office && <span className={`${chip} jk-pf-area bg-slate-100 text-ink-2`}>{PIN}{fill(t.pfOfficeChip, { name: office[lang] })}</span>}
            </>}
            action={<Link href={workHref} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-deep px-4 font-semibold text-white hover:bg-civic-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
              {publisherOnly ? t.rnPublish : t.pfOpenOffice}<span aria-hidden className="rtl:rotate-180">→</span>
            </Link>}
          />
          <StaffPanel today={today} hasOffice={!!actor?.offices.length} actions={actions} tab={tab} reports={reports} reportsFailed={reportsFailed} filter={filter} page={page} t={t} lang={lang} now={now} />
        </div>
        <QueuedReports />
      </div>
    );
  }

  const tab = parseTab(sp.tab, CITIZEN_TABS);
  const [[area, follows, ideas, questions], support] = await Promise.all([citizenParts!, supportPart!]);
  const n = (v: number | null) => (v === null ? "–" : fmtNum(v, lang));
  return (
    <div className="jk-pf mx-auto max-w-[62rem] space-y-4">
      <Link href="/" className={back}><span aria-hidden className="rtl:rotate-180">←</span>{t.pfBack}</Link>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-5">
        <ProfileCard
          name={name} email={email} avatar={avatar} menuLabel={t.pfMenuAria} signOut={signOut}
          chips={<>
            <span className={`${chip} jk-pf-role bg-[#d7efe2] text-brand-deep`}>{t.roleCitizen}</span>
            <span className={`${chip} jk-pf-area bg-slate-100 text-ink-2`}>{PIN}{lang === "bn" ? area.nameBn : area.nameEn}</span>
          </>}
          statsLabel={t.pfStatsAria}
          stats={[
            { label: t.pfStatReports, value: n(reportsFailed ? null : reports.length) },
            { label: t.pfStatResolved, value: n(reportsFailed ? null : reports.filter((r) => r.status === "resolved").length) },
            { label: t.pfStatSupport, value: n(support), hint: t.pfStatSupportHint },
          ]}
          menu={[{ href: "/me", label: t.pfMyActivity, active: true }, { href: "/settings", label: t.pfSettingsLang }]}
        />
        <CitizenPanel tab={tab} reports={reports} reportsFailed={reportsFailed} filter={filter} page={page} follows={follows} ideas={ideas} questions={questions} t={t} lang={lang} />
      </div>
      <QueuedReports />
    </div>
  );
}
