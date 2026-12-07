"use client";
import { useEffect, useState } from "react";
import { fill } from "@/components/ui/cx";
import type { Dict, Lang } from "@/lib/i18n";
import { fetchReplyTarget, timeLabel } from "@/lib/report-help-client";

/**
 * The band under the progress line while the office has not replied yet. When the office has set a reply target (sla_policies) it adds
 * that target as "about N days", the office's own goal, never a promise or a date. Without a target it says only that no reply has come.
 */
export default function IssueReplyNote({ t, lang, constituencyId, category }: { t: Dict; lang: Lang; constituencyId?: string; category: string }) {
  const [hours, setHours] = useState<number | null>(null);
  useEffect(() => {
    if (!constituencyId) return;
    let live = true;
    fetchReplyTarget(constituencyId, category).then((r) => { if (live && r) setHours(r.ack_hours); }).catch(() => {});
    return () => { live = false; };
  }, [constituencyId, category]);
  return (
    <p className="jk-ip-note flex items-start gap-3 rounded-xl bg-[#f6efd9] px-4 py-3 text-[0.9375rem]">
      <svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></svg>
      <span>{hours ? fill(t.ipNoReplyTarget, { time: timeLabel(t, lang, hours) }) : t.ipNoReply}</span>
    </p>
  );
}
