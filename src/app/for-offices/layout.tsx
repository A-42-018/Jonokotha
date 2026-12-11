import GroupDict from "@/components/ui/GroupDict";

/** The sales strings reach the browser only here, for the estimator and the request form (lib/client-dict.ts). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <GroupDict groups={["sales"]}>{children}</GroupDict>;
}
