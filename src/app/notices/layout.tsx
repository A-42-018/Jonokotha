import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import GroupDict from "@/components/ui/GroupDict";
import { flagOrDemo } from "@/lib/demo-mode-server";
import { FLAGS } from "@/lib/flags";

/** The public notice board (NT-P1). With the build flag off the pages do not exist; the server flag `gov_notices` is checked by each read. */
export default async function NoticesLayout({ children }: { children: ReactNode }) {
  if (!(await flagOrDemo(FLAGS.notices))) notFound();
  return <GroupDict groups={["notices"]}>{children}</GroupDict>;
}
