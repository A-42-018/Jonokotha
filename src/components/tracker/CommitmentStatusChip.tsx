"use client";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import { cx } from "@/components/ui/cx";
import { useT } from "@/components/ui/useT";
import type { CommitmentStatus } from "@/lib/commitments-api";

export const COMMITMENT_LOOK: Record<CommitmentStatus, { tint: string; icon: HelpIconName }> = {
  delivered: { tint: "jk-chip-done", icon: "check" },
  in_progress: { tint: "jk-chip-progress", icon: "clock" },
  delayed: { tint: "jk-chip-new", icon: "alert" },
  planned: { tint: "jk-chip-off", icon: "circle" },
  dropped: { tint: "jk-rose text-danger", icon: "cross" },
};

/** A commitment's status as the office marked it: colour, an icon and words. */
export default function CommitmentStatusChip({ status }: { status: CommitmentStatus }) {
  const t = useT();
  const look = COMMITMENT_LOOK[status];
  return (
    <span className={cx("jk-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold", look.tint)}>
      <HelpIcon name={look.icon} className="size-4" />
      {t[`tkSt_${status}` as "tkSt_planned"]}
    </span>
  );
}
