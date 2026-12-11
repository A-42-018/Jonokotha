import type { ReactNode } from "react";

export type ChipLook = "done" | "progress" | "new" | "off";
// 2px line icons, one shape per look, so a state never rests on colour alone.
const PATH: Record<ChipLook, string> = {
  done: "M8.5 12.5l2.5 2.5 4.5-5",
  progress: "M12 7.5V12l3 2",
  new: "M7.5 12h3l1 2h1l1-2h3",
  off: "M9 9l6 6M15 9l-6 6",
};

/** A state as colour, icon and words. */
export default function LineChip({ look, children }: { look: ChipLook; children: ReactNode }) {
  return (
    <span className={`jk-chip jk-chip-${look} inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold`}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d={PATH[look]} />
      </svg>
      {children}
    </span>
  );
}
