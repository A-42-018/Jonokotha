"use client";
import { useEffect, useState } from "react";
import type { Dict, Lang } from "@/lib/i18n";
import { fillNum } from "@/lib/format";
import { fetchReplyTarget, timeLabel, type ReplyTarget } from "@/lib/report-help-client";
import Card from "../ui/Card";

type State = { key: string; status: "fail" } | { key: string; status: "done"; target: ReplyTarget | null };

/**
 * "What happens next". The reply range is the office's own configured target (sla_policies) or a plain statement that none exists.
 * It is a goal, never a promise: the note under it says so, and no date or clock time is ever shown.
 */
export default function ExpectationCard({ t, lang, constituencyId, category, afterSend = false }: { t: Dict; lang: Lang; constituencyId: string; category?: string; afterSend?: boolean }) {
  const key = `${constituencyId}|${category ?? ""}`;
  const [got, setGot] = useState<State>();
  useEffect(() => {
    let live = true;
    if (!category) return;
    fetchReplyTarget(constituencyId, category)
      .then((target) => { if (live) setGot({ key, status: "done", target }); })
      .catch(() => { if (live) setGot({ key, status: "fail" }); });
    return () => { live = false; };
  }, [constituencyId, category, key]);
  // An answer for another type or area counts as "still loading".
  const state = got && got.key === key ? got : undefined;

  return (
    <Card as="section" tone="info" className="space-y-2 text-start text-sm" title={t.rfExpectTitle} headingAs="h3">
      <p>{afterSend ? t.rfExpectReview : t.rfExpectRef}</p>
      {!afterSend && <p>{t.rfExpectReview}</p>}
      {!category ? null : !state ? (
        <p className="text-muted" role="status">{t.rfTargetLoading}</p>
      ) : state.status === "fail" ? (
        <p className="text-muted">{t.rfTargetFail}</p>
      ) : state.target ? (
        <>
          <p className="font-medium">{fillNum(t.rfTargetAck, { time: timeLabel(t, lang, state.target.ack_hours) }, lang)}</p>
          <p>{fillNum(t.rfTargetUpdate, { time: timeLabel(t, lang, state.target.update_hours) }, lang)}</p>
          <p className="text-muted">{t.rfTargetNote}</p>
        </>
      ) : (
        <p className="font-medium">{t.rfTargetNone}</p>
      )}
    </Card>
  );
}
