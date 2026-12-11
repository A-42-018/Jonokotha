import type { ReactNode } from "react";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";

/** One task in the middle of the page: an icon, a title, a line of help, then the task itself. */
export default function CentreCard({ icon, title, lead, children }: { icon: HelpIconName; title: string; lead?: string; children: ReactNode }) {
  return (
    <div className="jk-card mx-auto w-full max-w-lg space-y-5 p-5 sm:p-8">
      <span className="jk-mint mx-auto flex size-16 items-center justify-center rounded-full">
        <HelpIcon name={icon} className="size-7" />
      </span>
      <div className="space-y-2 text-center">
        <h1 className="jk-h1">{title}</h1>
        {lead && <p className="text-muted">{lead}</p>}
      </div>
      {children}
    </div>
  );
}
