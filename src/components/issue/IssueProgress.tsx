import StatusTimeline from "@/components/issue/StatusTimeline";
import type { Dict, Lang } from "@/lib/i18n";
import type { CaseRecord, Status } from "@/lib/types";

const ORDER: Status[] = ["received", "acknowledged", "referred", "resolved"];

/**
 * "How far it has got": the four public steps as a line of circles, with the dated history folded under a native disclosure.
 * A step counts as done only when the public timeline shows it (or it is the first step), so a report closed without being forwarded
 * never shows the agency step as done.
 */
export default function IssueProgress({ c, t, lang }: { c: CaseRecord; t: Dict; lang: Lang }) {
  const now = Math.max(0, ORDER.indexOf(c.status));
  const seen = new Set(c.timeline.map((e) => e.status));
  const labels = [t.ipStep1, t.ipStep2, t.ipStep3, t.ipStep4];
  const steps = ORDER.map((s, i) => {
    const current = i === now && s !== "resolved";
    const done = !current && (i === 0 || i === now || (i < now && seen.has(s)));
    return { label: labels[i], done, current };
  });
  const fill = steps.length > 1 ? (now / (steps.length - 1)) * 100 : 0;

  return (
    <section aria-labelledby="ip-progress" className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="ip-progress" className="font-heading text-lg font-bold">{t.ipProgress}</h2>
        <span aria-hidden className="hidden h-px min-w-6 flex-1 bg-line/40 sm:block" />
      </div>
      <ol aria-label={t.ipStepsAria} className="relative grid grid-cols-4">
        {/* Track behind the circles, from the first circle's centre to the last; the green part reaches the current step. */}
        <span aria-hidden className="absolute start-[12.5%] end-[12.5%] top-5 h-0.5 bg-line/30" />
        <span aria-hidden className="absolute start-[12.5%] top-5 h-0.5 bg-civic" style={{ width: `${fill * 0.75}%` }} />
        {steps.map((s, i) => (
          <li key={i} className="relative flex flex-col items-center px-1 text-center">
            <span aria-hidden className={s.done
              ? "grid size-10 place-items-center rounded-full bg-civic text-white"
              : s.current
                ? "jk-ip-now grid size-10 place-items-center rounded-full bg-civic ring-4 ring-civic/20"
                : "jk-ip-dot grid size-10 place-items-center rounded-full border-2 border-line/40 bg-[#fff]"}>
              {s.done
                ? <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                : <span className={s.current ? "size-3.5 rounded-full bg-[#fff]" : "size-3 rounded-full bg-line/40"} />}
            </span>
            <span className={`mt-2 text-sm leading-snug sm:text-[0.9375rem] ${s.current ? "font-bold" : s.done ? "font-semibold" : "text-ink-2"}`}>{s.label}</span>
            <span className="sr-only">: {s.done ? t.ipStepDone : s.current ? t.ipStepNow : t.ipStepLater}</span>
          </li>
        ))}
      </ol>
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
