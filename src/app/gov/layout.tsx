import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import GroupDict from "@/components/ui/GroupDict";
import { flagOrDemo } from "@/lib/demo-mode-server";
import { FLAGS_NT } from "@/lib/flags-nt";

/** Ministry and office pages (NT-M1). With the build flag off they do not exist; the server flag `gov_directory` is checked by each read. */
export default async function GovLayout({ children }: { children: ReactNode }) {
  if (!(await flagOrDemo(FLAGS_NT.govDirectory))) notFound();
  return <GroupDict groups={["notices"]}>{children}</GroupDict>;
}
