import Link from "next/link";
import { notFound } from "next/navigation";
import CaseFrame from "@/components/office/CaseFrame";
import Copilot from "@/components/office/Copilot";
import NotesAndAssign from "@/components/office/NotesAndAssign";
import AuditList from "@/components/office/AuditList";
import OfficeActions from "@/components/office/OfficeActions";
import StatusChip from "@/components/ui/StatusChip";
import SampleCasePhoto from "@/components/office/SampleCasePhoto";
import NoAccess from "@/components/ui/NoAccess";
import { AGENCIES } from "@/lib/demo-data";
import { dict, fmtDate, getLang } from "@/lib/i18n";
import { auditFromTimeline, caseRights } from "@/lib/office-actions";
import ReferralStatus from "@/components/issue/ReferralStatus";
import MediaReview from "@/components/office/MediaReview";
import Outbox from "@/components/office/Outbox";
import StepChecklist from "@/components/office/StepChecklist";
import SamePhotoHint from "@/components/office/SamePhotoHint";
import { readReferral } from "@/lib/referral";
import { getCase } from "@/lib/store";
import { guardStaff } from "@/lib/guard";
import { HOME, homeRoles } from "@/lib/landing";

export default async function Case({ params }: PageProps<"/office/[ref]">) {
  const { ref } = await params;
  const { sb, denied, actor } = await guardStaff(`/office/${ref}`);
  const lang = await getLang();
  const t = dict[lang];
  if (denied) return <NoAccess t={t} email={denied.email} role={denied.role} next={`/office/${ref}`} />;
  const c = await getCase(sb, ref);
  if (!c) notFound();
  // `public_cases` shows every published case to any signed-in person; the office pages must only open a case this account's own scope can read (the same rule as GET /office/issues/{ref}).
  const { data: mine } = await sb.from("issues").select("id,constituency_id,assigned_to").eq("ref", ref).maybeSingle();
  if (!mine) notFound();
  // Only offer what this role may actually do here; the database still refuses anything else.
  const rights = caseRights(actor, { constituencyId: mine.constituency_id, assignedTo: mine.assigned_to });
  const referral = await readReferral(sb, ref);
  const agency = AGENCIES.find((a) => a.id === c.ai.agencyId);
  // "Back" goes to this person's own start page: a liaison or officer has no office overview.
  const role = actor ? homeRoles({ platformRole: actor.role, offices: actor.offices.map((o) => o.officeRole) })[0] : undefined;
  const home = role && role !== "admin" && role !== "moderator" ? HOME[role] : "/office";
  return (
    <CaseFrame
      t={t}
      back={<Link href={home} className="inline-flex min-h-11 items-center text-civic underline focus-visible:outline-2 focus-visible:outline-civic">← {t.back}</Link>}
      header={(
        <header className="space-y-2">
          <h1 className="break-words jk-h1">{c.title}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span>{c.ref}</span>
            <StatusChip status={c.status} label={t.statuses[c.status]} />
            <span className="text-teal-strong">{t.cats[c.category]}</span>
            <span className="min-w-0 max-w-full break-words">{c.area || t.ofNoArea}</span>
            <span>{fmtDate(c.createdAt, lang)}</span>
          </div>
        </header>
      )}
      actions={<OfficeActions cref={c.ref} status={c.status} enabled={rights.actions} />}
      aside={(
        <>
          <Copilot c={c} agency={agency} />
          <Outbox cref={c.ref} />
          <SamePhotoHint cref={c.ref} />
          <StepChecklist cref={c.ref} readOnly={!rights.update} />
        </>
      )}
    >
      <section aria-labelledby="rep-title" className="jk-card space-y-2 rounded-2xl p-4">
        <h2 id="rep-title" className="font-semibold">{t.ofReport}</h2>
        <SampleCasePhoto refId={c.ref} t={t} lang={lang} />
        <p className="whitespace-pre-wrap break-words">{c.description}</p>
      </section>
      <MediaReview cref={c.ref} readOnly={!rights.update} />
      <ReferralStatus timeline={c.timeline} referral={referral} t={t} lang={lang} staff />
      <NotesAndAssign cref={c.ref} canAssign={rights.assign} readOnly={!rights.update} />
      <AuditList entries={auditFromTimeline(c.timeline)} t={t} lang={lang} />
    </CaseFrame>
  );
}
