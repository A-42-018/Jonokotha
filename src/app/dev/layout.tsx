import type { ReactNode } from "react";
import GroupDict from "@/components/ui/GroupDict";

/** Review pages show staff screens too, so they get the office and admin strings the root layout leaves out (lib/client-dict.ts). */
export default function DevLayout({ children }: { children: ReactNode }) {
  return <GroupDict groups={["office", "admin", "reportMedia"]}>{children}</GroupDict>;
}
