import Link from "next/link";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import LineChip from "@/components/ui/LineChip";
import { fillNum, fmtDay } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { sourceHost, type RepView } from "@/lib/mp-api";

const pill = (variant: "primary" | "secondary" | "ghost") => cx(buttonClass({ variant }), "!rounded-full");

/** Verified representative card: verification date and source always shown; sample entries say so. */
export default function RepCard({ rep, t, lang, showProfile = true, confirm, stats }: { rep: RepView; t: Dict; lang: Lang; showProfile?: boolean; confirm?: React.ReactNode; stats?: React.ReactNode }) {
  const host = sourceHost(rep.source);
  return (
    <article className="jk-card flex h-full flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img loading="lazy" decoding="async" src={rep.photoUrl ?? "/illustrations/mp-portrait.svg"} alt={rep.photoUrl ? rep.name : ""} className={`size-20 shrink-0 rounded-full border-2 border-civic/20 bg-slate-50 ${rep.photoUrl ? "object-cover" : ""}`} />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <LineChip look="done">{t.mpVerified}</LineChip>
            {rep.sample && <CapabilityLabel status="sample" />}
          </div>
          <h3 className="break-words text-lg font-semibold text-foreground">{rep.name}</h3>
          <p className="text-sm">{rep.role}{rep.constituency && ` · ${rep.constituency}`}</p>
          {rep.party && <p className="text-sm text-muted">{rep.party}</p>}
          {rep.roleNote && <p className="text-sm font-medium text-foreground">{rep.roleNote}</p>}
        </div>
      </div>
      {stats}
      <p className="text-sm text-muted">
        {rep.verifiedAt && <>{fillNum(t.mpVerifiedOn, { date: fmtDay(rep.verifiedAt, lang) }, lang)}</>}
        {host && <> · {t.mpSource}: {host}</>}
        {rep.photoUrl && <> · {t.mpPhotoCredit}</>}
      </p>
      <div className="mt-auto flex flex-wrap gap-2">
        <Link href="/ask" className={pill("primary")}>{t.mpAsk}</Link>
        {showProfile && <Link href={`/mp/${rep.id}`} className={pill("secondary")}>{t.mpProfile}</Link>}
        <Link href="/report" className={pill("ghost")}>{t.mpReport}</Link>
        {confirm}
      </div>
    </article>
  );
}
