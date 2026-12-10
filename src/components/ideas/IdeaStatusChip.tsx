"use client";
import { useT } from "@/components/ui/useT";
import type { Dict } from "@/lib/i18n";
import type { IdeaStatus } from "@/lib/ideas";

export const ideaStatusLabel = (t: Dict, s: IdeaStatus) => t[`idSub_${s}` as keyof Dict] as string;

type Look = "done" | "progress" | "new" | "off";
const LOOK: Record<IdeaStatus, Look> = {
  submitted: "new", moderation: "new", needs_info: "new", office_review: "progress", under_consideration: "progress",
  planned: "done", in_progress: "done", implemented: "done", not_planned: "off",
};
// 2px line icons, one shape per group, so the state never rests on colour alone.
const PATH: Record<Look, string> = {
  done: "M8.5 12.5l2.5 2.5 4.5-5",
  progress: "M12 7.5V12l3 2",
  new: "M7.5 12h3l1 2h1l1-2h3",
  off: "M9 9l6 6M15 9l-6 6",
};

/** Status of an idea as colour, icon and words. */
export default function IdeaStatusChip({ status }: { status: IdeaStatus }) {
  const t = useT();
  const look = LOOK[status];
  return (
    <span className={`jk-chip jk-chip-${look} inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold`}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d={PATH[look]} />
      </svg>
      {ideaStatusLabel(t, status)}
    </span>
  );
}
