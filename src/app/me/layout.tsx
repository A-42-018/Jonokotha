import type { ReactNode } from "react";
import GroupDict from "@/components/ui/GroupDict";

/** The page shows videos still waiting on this phone (NT-V2), whose strings are the page-scoped group `reportMedia` (lib/client-dict.ts). */
export default function MeLayout({ children }: { children: ReactNode }) {
  return <GroupDict groups={["reportMedia"]}>{children}</GroupDict>;
}
