"use client";
import { useEffect, useState } from "react";
import type { Dict, Lang } from "@/lib/i18n";
import { fill } from "@/components/ui/cx";
import { fetchReplyTarget, timeLabel, type ReplyTarget } from "@/lib/report-help-client";

type Got = { status: "fail" } | { status: "done"; target: ReplyTarget | null };

/**
 * "What happens next" on the sent screen: today (filed), the office's reply target, and its next-update target, as three steps.
 * The times are the office's own targets (sla_policies), never promises; with no target set, the steps carry no times and the line under
 * them says so. Nothing is shown as a date.
 */
export default function SentTimeline({ t, lang, constituencyId, category }: { t: Dict; lang: Lang; constituencyId?: string; category?: string }) {
  const [got, setGot] = useState<Got>();
  useEffect(() => {
    if (!constituencyId || !category) return;
    let live = true;
    fetchReplyTarget(constituencyId, category)
      .then((target) => { if (live) setGot({ status: "done", target }); })
      .catch(() => { if (live) setGot({ status: "fail" }); });
    return () => { live = false; };
  }, [constituencyId, category]);
  const target = got?.status === "done" ? got.target : null;
  const about = (h: number) => fill(t.snAbout, { time: timeLabel(t, lang, h) });

  const steps = [
    { top: t.snToday, label: t.snFiled, done: true, icon: <path d="M5 12.5l4.5 4.5L19 7.5" /> },
    { top: target ? about(target.ack_hours) : null, label: t.snAck, done: false, icon: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 2" /></> },
    { top: target ? about(target.update_hours) : null, label: t.snUpdate, done: false, icon: <path d="M12 3a5 5 0 0 0-5 5v3.5L5.5 15h13L17 11.5V8a5 5 0 0 0-5-5Zm-2 15a2 2 0 0 0 4 0" /> },
  ];

  return (
    <section aria-labelledby="sn-next" className="space-y-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="h-px flex-1 bg-line/40" />
        <h2 id="sn-next" className="font-heading text-lg font-bold">{t.rfExpectTitle}</h2>
        <span aria-hidden className="h-px flex-1 bg-line/40" />
      </div>
      <div className="jk-sn-steps rounded-2xl bg-[#f3eedf] px-3 py-4 sm:px-5">
        <ol aria-label={t.snTimelineAria} className="relative grid grid-cols-3">
          {/* The line behind the circles: solid green for the step done, pale for the rest. */}
          <span aria-hidden className="absolute start-[16.66%] end-[50%] top-5 h-0.5 bg-civic" />
          <span aria-hidden className="absolute start-[50%] end-[16.66%] top-5 h-0.5 bg-line/30" />
          {steps.map((s, i) => (
            <li key={i} className="relative flex flex-col items-center text-center">
              <span aria-hidden className={s.done
                ? "grid size-10 place-items-center rounded-full bg-civic text-white"
                : "jk-sn-dot grid size-10 place-items-center rounded-full border-2 border-civic/60 bg-white text-civic"}>
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{s.icon}</svg>
              </span>
              {s.top && <span className="mt-2 font-semibold">{s.top}</span>}
              <span className={s.top ? "text-[0.9375rem] text-ink-2" : "mt-2 text-[0.9375rem] font-semibold"}>{s.label}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-center text-sm text-muted" role={got ? undefined : "status"}>
        {!got ? (category ? t.rfTargetLoading : t.rfExpectReview) : got.status === "fail" ? t.rfTargetFail : target ? t.rfTargetNote : t.rfTargetNone}
      </p>
    </section>
  );
}
