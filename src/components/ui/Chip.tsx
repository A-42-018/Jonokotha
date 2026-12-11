import type { ReactNode } from "react";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import { cx } from "./cx";

/** A small label with colour, an icon and words. `tint` is one of the jk-chip-* classes. */
export default function Chip({ tint, icon, children }: { tint: string; icon?: HelpIconName; children: ReactNode }) {
  return (
    <span className={cx("jk-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold", tint)}>
      {icon && <HelpIcon name={icon} className="size-4" />}
      {children}
    </span>
  );
}
