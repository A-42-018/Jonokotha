"use client";
import Link from "next/link";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDay } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { ideaParts } from "@/lib/idea-parts";
import { progress } from "@/lib/ideas-r11-api";
import type { Idea } from "@/lib/ideas";
import IdeaStatusChip from "./IdeaStatusChip";
import { ShareIdeaButton, SupportButton, useIdeaSupport } from "./IdeaSupport";

/**
 * One idea in the list: status, title and short text, one summary band (support, progress, what the office said) and two actions.
 * Translation, read aloud, reporting and discussion are on the idea's own page.
 */
export default function IdeaCard({ idea, signedIn, heading: H = "h2" }: { idea: Idea; signedIn: boolean; heading?: "h2" | "h3" }) {
  const t = useT();
  const lang = useLang();
  const support = useIdeaSupport(idea);
  const parts = ideaParts(idea.summary);
  const href = `/ideas/${encodeURIComponent(idea.id)}`;

  return (
    <article id={idea.id} className="jk-card flex h-full flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <IdeaStatusChip status={idea.status} />
          {idea.sample && <CapabilityLabel status="sample" />}
        </div>
        <p className="text-sm text-muted">{t.cats[idea.category]}{idea.area && ` · ${idea.area}`} · {fmtDay(idea.createdAt, lang)}</p>
      </div>
      <H className="text-xl font-bold leading-snug text-foreground">
        <Link href={href} className="inline-block py-1 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{idea.title}</Link>
      </H>
      <p className="line-clamp-3 break-words text-base text-ink-2">{parts ? `${parts.problem} ${parts.solution}` : idea.summary}</p>
      <Band idea={idea} count={support.count} />
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
        <SupportButton support={support} signedIn={signedIn} next="/ideas" />
        <ShareIdeaButton idea={idea} />
      </div>
    </article>
  );
}

function Band({ idea, count }: { idea: Idea; count: number }) {
  const t = useT();
  const lang = useLang();
  const th = idea.threshold;
  const pc = th ? (th.reachedAt ? 100 : progress(count, th.target)) : 0;
  // What the right side says: the office's answer state once the target is reached, the target itself before that.
  const state = !th ? null
    : th.state === "overdue" ? { text: t.ixOverdue, tone: "text-danger" }
    : th.state === "answered" || th.state === "answered_late" ? { text: th.state === "answered" ? t.ixAnswered : t.ixAnsweredLate, tone: "text-leaf-strong" }
    : th.reachedAt ? { text: th.dueAt ? fillNum(t.ixDue, { date: fmtDay(th.dueAt, lang) }, lang) : t.ixReached, tone: "text-st-progress" }
    : { text: fillNum(t.irThreshShort, { t: th.target }, lang), tone: "text-muted" };
  return (
    <div className="jk-sand space-y-2 rounded-xl p-3">
      <p className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
        <span className="font-semibold">{fillNum(t.idSupportCount, { n: count }, lang)}</span>
        {state && <span className={`font-semibold ${state.tone}`}>{state.text}</span>}
      </p>
      {th && (
        <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pc} aria-label={fillNum(t.ixThreshBar, { pc }, lang)} className="jk-track h-2 overflow-hidden rounded-full">
          <div className="h-full rounded-full bg-civic" style={{ width: `${pc}%` }} />
        </div>
      )}
      {idea.reason
        ? <p className="text-sm"><span className="font-semibold">{t.idReason}: </span>{idea.reason}</p>
        : <p className="text-sm text-muted">{t[`idHelp_${idea.status}` as keyof Dict] as string}</p>}
    </div>
  );
}
