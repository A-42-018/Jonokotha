import type { ReactNode } from "react";
import GroupDict from "@/components/ui/GroupDict";

/** The report form can record, shrink and queue a video (NT-V2); its strings are the page-scoped group `reportMedia` (lib/client-dict.ts). */
export default function ReportLayout({ children }: { children: ReactNode }) {
  return <GroupDict groups={["reportMedia"]}>{children}</GroupDict>;
}
