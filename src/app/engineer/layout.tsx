import GroupDict from "@/components/ui/GroupDict";

/** The engineer office screens. The workspace strings are page-scoped (lib/client-dict.ts); each page guards the account itself. */
export default function EngineerLayout({ children }: LayoutProps<"/engineer">) {
  return <GroupDict groups={["office", "work", "reportMedia"]}>{children}</GroupDict>;
}
