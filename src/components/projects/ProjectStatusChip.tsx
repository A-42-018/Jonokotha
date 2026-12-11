"use client";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import { cx } from "@/components/ui/cx";
import { useT } from "@/components/ui/useT";
import type { ProjectStatus } from "@/lib/projects-api";

const LOOK: Record<ProjectStatus, { tint: string; icon: HelpIconName }> = {
  planned: { tint: "jk-chip-off", icon: "circle" },
  in_progress: { tint: "jk-chip-progress", icon: "clock" },
  completed: { tint: "jk-chip-done", icon: "check" },
  paused: { tint: "jk-chip-new", icon: "alert" },
  cancelled: { tint: "jk-chip-off", icon: "cross" },
};

/** A project's status as the office marked it: colour, an icon and words. */
export default function ProjectStatusChip({ status }: { status: ProjectStatus }) {
  const t = useT();
  const look = LOOK[status];
  return (
    <span className={cx("jk-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold", look.tint)}>
      <HelpIcon name={look.icon} className="size-4" />
      {t[`pjSt_${status}`]}
    </span>
  );
}
