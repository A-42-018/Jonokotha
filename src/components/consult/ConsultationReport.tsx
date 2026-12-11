"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Chip from "@/components/ui/Chip";
import EmptyState from "@/components/ui/EmptyState";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fetchConsultReport, groupName, isNotFound, type AgreementRow, type Pattern } from "@/lib/consult-api";
import { fillNum, fmtDay } from "@/lib/format";
import { pct } from "@/lib/r11";

/** "আপনারা বললেন, যা করা হলো" (F7.1): the published report. Aggregates only; the server hides every group and figure under 5 people. */
export default function ConsultationReport(props: { refId: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

const LOOK: Record<Pattern, { tint: string; icon: HelpIconName }> = {
  common_ground: { tint: "jk-chip-done", icon: "check" },
  divided: { tint: "jk-chip-progress", icon: "arrow" },
  mixed: { tint: "jk-chip-new", icon: "circle" },
  low_support: { tint: "jk-chip-off", icon: "cross" },
};

function Inner({ refId }: { refId: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["consultation-report", refId], queryFn: () => fetchConsultReport(refId), retry: (n, e) => !isNotFound(e) && n < 2 });
  const back = <Link href={`/consultations/${encodeURIComponent(refId)}`} className="inline-flex min-h-11 items-center text-civic underline">← {t.rpBack}</Link>;
  if (q.error && isNotFound(q.error)) return <div className="space-y-3">{back}<EmptyState title={t.rpNotFound} body={t.rpNotFoundBody} /></div>;
  const r = q.data;
  return (
    <div className="space-y-4">
      {back}
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {r && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Chip tint="jk-chip-progress" icon="check">{t.csTabReported}</Chip>
              {r.is_sample && <CapabilityLabel status="sample" />}
              {r.published_at && <span className="text-sm text-muted">{fillNum(t.rpPublished, { date: fmtDay(r.published_at, lang) }, lang)}</span>}
              <span className="text-sm text-muted">{r.participants === null ? t.rpPeopleFew : fillNum(t.rpPeople, { n: r.participants }, lang)}</span>
            </div>
            <div className="grid gap-4 md:grid-cols-2 md:items-start">
              {(r.you_said_we_did || r.summary_bn) && (
                <div className="space-y-4">
                  {r.you_said_we_did && (
                    <section aria-labelledby="rp-did" className="jk-mint space-y-2 rounded-2xl p-4">
                      <h2 id="rp-did" className="flex items-center gap-2 font-semibold"><HelpIcon name="check" className="size-5" />{t.rpDidTitle}</h2>
                      <p className="whitespace-pre-line break-words">{r.you_said_we_did}</p>
                    </section>
                  )}
                  {r.summary_bn && (
                    <section aria-labelledby="rp-sum" className="jk-card space-y-2 rounded-2xl p-4">
                      <h2 id="rp-sum" className="jk-h3">{t.rpSummary}</h2>
                      <p className="whitespace-pre-line break-words">{r.summary_bn}</p>
                    </section>
                  )}
                </div>
              )}
              {(r.actions.length > 0 || r.groups.length > 0) && (
                <div className="jk-card space-y-3 rounded-2xl p-4">
                  {r.actions.length > 0 && (
                    <section aria-labelledby="rp-actions" className="space-y-1">
                      <h2 id="rp-actions" className="jk-h3">{t.rpActions}</h2>
                      <ul className="list-disc space-y-1 ps-5">{r.actions.map((a, i) => <li key={i} className="break-words">{a.text}</li>)}</ul>
                    </section>
                  )}
                  {r.groups.length > 0 && (
                    <section aria-labelledby="rp-groups" className="space-y-1">
                      <h2 id="rp-groups" className="jk-h3">{t.rpGroups}</h2>
                      <ul className="flex flex-wrap gap-2">{r.groups.map((g) => <li key={g.group}><Chip tint="jk-chip-off" icon="user">{fillNum(t.rpGroup, { name: groupName(g.group, lang) }, lang)} · {fillNum(t.rpGroupSize, { n: g.size }, lang)}</Chip></li>)}</ul>
                      {r.hidden_groups > 0 && <p className="text-sm text-muted">{fillNum(t.rpHidden, { n: r.hidden_groups }, lang)}</p>}
                      <p className="text-sm text-muted">{t.rpAssoc}</p>
                    </section>
                  )}
                </div>
              )}
            </div>
            {r.agreement.length > 0 && (
              <>
                <div className="jk-amber-soft jk-solid flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl px-4 py-3 text-sm">
                  <p className="min-w-0 flex-1 basis-64"><strong>{t.b4HowRead}</strong> {t.rpAside}</p>
                  <ul className="flex flex-wrap gap-3">
                    {([["bg-leaf-strong", t.csAgree], ["bg-danger", t.csDisagree], ["bg-slate-400", t.csPass]] as const).map(([colour, name]) => <li key={name} className="flex items-center gap-1.5"><span aria-hidden className={`size-3 rounded-sm ${colour}`} />{name}</li>)}
                  </ul>
                </div>
                <section aria-labelledby="rp-st" className="jk-card rounded-2xl p-4 sm:p-5">
                  <h2 id="rp-st" className="jk-h3">{t.rpStatements}</h2>
                  <ul className="divide-y divide-line">{r.agreement.map((a) => <li key={a.statement_id} className="py-4 last:pb-0"><Row a={a} /></li>)}</ul>
                </section>
              </>
            )}
            <details className="jk-card rounded-2xl px-4 py-2">
              <summary className="min-h-11 cursor-pointer py-2 font-medium">{t.rpHow}</summary>
              <p className="mt-1 text-sm">{t.rpHowBody}</p>
            </details>
          </>
        )}
      </AsyncBlock>
    </div>
  );
}

function Row({ a }: { a: AgreementRow }) {
  const t = useT();
  const lang = useLang();
  const agree = pct(a.agree_pct);
  const groups = a.groups.filter((g) => g.agree_pct !== null);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="min-w-0 flex-1 basis-60 break-words font-semibold">{a.text}</h3>
      {a.pattern && <Chip tint={LOOK[a.pattern].tint} icon={LOOK[a.pattern].icon}>{t[`rpPattern_${a.pattern}` as "rpPattern_mixed"]}</Chip>}
      {agree === null ? <p className="basis-full text-sm text-muted">{t.rpVotesFew}. {t.r1FewNote}</p> : (
        <>
          <span aria-hidden className="flex h-3.5 basis-full overflow-hidden rounded-full bg-slate-200">
            <span className="bg-leaf-strong" style={{ width: `${agree}%` }} />
            <span className="bg-danger" style={{ width: `${pct(a.disagree_pct) ?? 0}%` }} />
            <span className="bg-slate-400" style={{ width: `${pct(a.pass_pct) ?? 0}%` }} />
          </span>
          <p className="text-sm">
            <strong>{fillNum(t.rpAgreeOf, { pc: agree }, lang)}</strong> · {fillNum(t.rpDisagreeOf, { pc: pct(a.disagree_pct) ?? 0 }, lang)} · {fillNum(t.rpPassOf, { pc: pct(a.pass_pct) ?? 0 }, lang)}
            {a.votes !== null && <span className="text-muted"> · {fillNum(t.rpVotes, { n: a.votes }, lang)}</span>}
          </p>
          {groups.length > 0 && (
            <ul className="flex flex-wrap gap-x-3 text-sm text-muted">{groups.map((g) => <li key={g.group}>{fillNum(t.rpGroupAgree, { name: groupName(g.group, lang), pc: pct(g.agree_pct) ?? 0 }, lang)}</li>)}</ul>
          )}
        </>
      )}
    </div>
  );
}
