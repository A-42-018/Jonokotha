import Link from "next/link";
import { notFound } from "next/navigation";
import Copilot from "@/components/office/Copilot";
import NotesAndAssign from "@/components/office/NotesAndAssign";
import AuditList from "@/components/office/AuditList";
import OfficeActions from "@/components/office/OfficeActions";
import StatusChip from "@/components/ui/StatusChip";
import SampleCasePhoto from "@/components/office/SampleCasePhoto";
import NoAccess from "@/components/ui/NoAccess";
import { AGENCIES } from "@/lib/demo-data";
import { dict, fmtDate, getLang } from "@/lib/i18n";
import { auditFromTimeline } from "@/lib/office-actions";
import ReferralStatus from "@/components/issue/ReferralStatus";
import Outbox from "@/components/office/Outbox";
import StepChecklist from "@/components/office/StepChecklist";
import SamePhotoHint from "@/components/office/SamePhotoHint";
import { readReferral } from "@/lib/referral";
import { getCase } from "@/lib/store";
import { guardStaff } from "@/lib/guard";

export default async function Case({ params }: PageProps<"/office/[ref]">) {
  const { ref } = await params;
  const { sb, denied } = await guardStaff(`/office/${ref}`);
  const lang = await getLang();
  const t = dict[lang];
  if (denied) return <NoAccess t={t} email={denied.email} role={denied.role} next={`/office/${ref}`} />;
  const c = await getCase(sb, ref);
  if (!c) notFound();
  // `public_cases` shows every published case to any signed-in person; the office pages must only open a case this account's own scope can read (the same rule as GET /office/issues/{ref}).
  const { data: mine } = await sb.from("issues").select("id").eq("ref", ref).maybeSingle();
  if (!mine) notFound();
  const referral = await readReferral(sb, ref);
  const agency = AGENCIES.find((a) => a.id === c.ai.agencyId);
  return (
    <div className="space-y-4">
      <Link href="/office" className="inline-flex min-h-11 items-center text-civic underline focus-visible:outline-2 focus-visible:outline-civic">← {t.back}</Link>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
      <div className="space-y-4">
      <header className="space-y-2">
        <h1 className="jk-h1">{c.title}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
          <span>{c.ref}</span>
          <StatusChip status={c.status} label={t.statuses[c.status]} />
          <span className="text-teal-strong">{t.cats[c.category]}</span>
          <span className="min-w-0 max-w-full break-words">{c.area || t.ofNoArea}</span>
          <span>{fmtDate(c.createdAt, lang)}</span>
        </div>
      </header>
      <section aria-labelledby="rep-title" className="space-y-2 jk-card p-4">
        <h2 id="rep-title" className="font-semibold text-slate-700">{t.ofReport}</h2>
        <SampleCasePhoto refId={c.ref} t={t} lang={lang} />
        <p className="whitespace-pre-wrap break-words">{c.description}</p>
      </section>
      <ReferralStatus timeline={c.timeline} referral={referral} t={t} lang={lang} staff />
      <AuditList entries={auditFromTimeline(c.timeline)} t={t} lang={lang} />
      <NotesAndAssign cref={c.ref} />
      </div>
      <div className="lg:sticky lg:top-4">
      <div className="space-y-4">
        <Copilot c={c} agency={agency} />
        <Outbox cref={c.ref} />
        <SamePhotoHint cref={c.ref} />
        <StepChecklist cref={c.ref} />
        <section aria-labelledby="act-h" className="space-y-3 jk-card p-4">
          <h2 id="act-h" className="font-medium">{t.ofActions}</h2>
          <p className="text-xs text-amber-800">{t.humanOnly}</p>
          <OfficeActions cref={c.ref} status={c.status} />
        </section>
      </div>
      </div>
      </div>
    </div>
  );
}
