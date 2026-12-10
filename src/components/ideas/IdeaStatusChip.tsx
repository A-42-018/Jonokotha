"use client";
import LineChip, { type ChipLook } from "@/components/ui/LineChip";
import { useT } from "@/components/ui/useT";
import type { Dict } from "@/lib/i18n";
import type { IdeaStatus } from "@/lib/ideas";

export const ideaStatusLabel = (t: Dict, s: IdeaStatus) => t[`idSub_${s}` as keyof Dict] as string;

const LOOK: Record<IdeaStatus, ChipLook> = {
  submitted: "new", moderation: "new", needs_info: "new", office_review: "progress", under_consideration: "progress",
  planned: "done", in_progress: "done", implemented: "done", not_planned: "off",
};

/** Status of an idea as colour, icon and words. */
export default function IdeaStatusChip({ status }: { status: IdeaStatus }) {
  const t = useT();
  return <LineChip look={LOOK[status]}>{ideaStatusLabel(t, status)}</LineChip>;
}
