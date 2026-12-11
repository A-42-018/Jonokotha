import StatusTimeline from "@/components/issue/StatusTimeline";
import { fmtDay } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { currentStepDate, issueSteps, STEP_ORDER } from "@/lib/issue-steps";
import type { ReferralInfo } from "@/lib/referral";
import type { CaseRecord } from "@/lib/types";
import { fill } from "@/components/ui/cx";

/**
 * "How far it has got": one dated headline, the four public steps as a line of circles, and the dated history folded under a native disclosure.
 * A step counts as done only when the public timeline shows it (or it is the first step), so a report closed without being forwarded
 * never shows the agency step as done. A step the report passed without a record says "skipped"; the step after the agency says
 * "not tracked here yet" until the agency's own registration is known. The page never shows who reported it.
 */
export default function IssueProgress({ c, t, lang, referral }: { c: CaseRecord; t: Dict; lang: Lang; referral?: ReferralInfo | null }) {
  const now = Math.max(0, STEP_ORDER.indexOf(c.status));
  const labels = [t.ipStep1, t.ipStep2, t.ipStep3, t.ipStep4];
  const states = issueSteps(c, referral);
  const steps = states.map((state, i) => ({ label: labels[i], state, done: state === "done", current: state === "current" }));
  const reach = steps.length > 1 ? (now / (steps.length - 1)) * 100 : 0;
  const date = fmtDay(currentStepDate(c), lang);
  const headline = c.status === "resolved" ? fill(t.fpIsHeadResolved, { date })
    : c.status === "referred" ? fill(t.fpIsHeadReferred, { date, agency: referral?.agency_name || t.fpIsAgencyFallback })
    : c.status === "acknowledged" ? fill(t.fpIsHeadSeen, { date })
    : fill(t.fpIsHeadReceived, { date });

  return (
    <section aria-labelledby="ip-progress" className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="ip-progress" className="font-heading text-lg font-bold">{t.ipProgress}</h2>
        <span aria-hidden className="hidden h-px min-w-6 flex-1 bg-line/40 sm:block" />
      </div>
      <p className="jk-ip-headline text-[1.0625rem] font-semibold leading-snug">{headline}</p>
      <ol aria-label={t.ipStepsAria} className="relative grid grid-cols-4">
        {/* Track behind the circles, from the first circle's centre to the last; the green part reaches the current step. */}
        <span aria-hidden className="absolute start-[12.5%] end-[12.5%] top-5 h-0.5 bg-line/30" />
        <span aria-hidden className="absolute start-[12.5%] top-5 h-0.5 bg-civic" style={{ width: `${reach * 0.75}%` }} />
        {steps.map((s, i) => (
          <li key={i} className="relative flex flex-col items-center px-1 text-center">
            <span aria-hidden className={s.done
              ? "grid size-10 place-items-center rounded-full bg-civic text-white"
              : s.current
                ? "jk-ip-now grid size-10 place-items-center rounded-full bg-civic ring-4 ring-civic/20"
                : s.state === "pending"
                  ? "jk-ip-dot grid size-10 place-items-center rounded-full border-2 border-line/40 bg-[#fff]"
                  : "jk-ip-dot grid size-10 place-items-center rounded-full border-2 border-dashed border-ink-2/60 bg-[#fff] text-ink-2"}>
              {s.done
                ? <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                : s.state === "skipped" ? <span aria-hidden className="text-lg font-bold">–</span>
                : s.state === "untracked" ? <span aria-hidden className="text-lg font-bold">?</span>
                : <span className={s.current ? "size-3.5 rounded-full bg-[#fff]" : "size-3 rounded-full bg-line/40"} />}
            </span>
            <span className={`mt-2 text-sm leading-snug sm:text-[0.9375rem] ${s.current ? "font-bold" : s.done ? "font-semibold" : "text-ink-2"}`}>{s.label}</span>
            {(s.state === "skipped" || s.state === "untracked") && <span className="mt-0.5 text-xs text-ink-2">{s.state === "skipped" ? t.fpIsStepSkipped : t.fpIsStepUntracked}</span>}
            <span className="sr-only">: {s.done ? t.ipStepDone : s.current ? t.ipStepNow : s.state === "skipped" ? t.fpIsStepSkipped : s.state === "untracked" ? t.fpIsStepUntracked : t.ipStepLater}</span>
          </li>
        ))}
      </ol>
      <p className="jk-ip-privacy text-sm text-muted">{t.fpIsPrivacy}</p>
      <details className="jk-ip-history group rounded-xl">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-lg font-medium text-civic underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-civic [&::-webkit-details-marker]:hidden">
          {t.ipHistory}
          <svg aria-hidden viewBox="0 0 20 20" className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 7.5 5 5 5-5" /></svg>
        </summary>
        <div className="mt-2 rounded-xl border border-line/30 p-4">
          <StatusTimeline steps={c.timeline.map((e) => ({ status: e.status, at: e.at }))} t={t} lang={lang} />
        </div>
      </details>
    </section>
  );
}
