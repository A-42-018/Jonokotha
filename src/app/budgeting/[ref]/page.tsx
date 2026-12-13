import { flagOrDemo } from "@/lib/demo-mode-server";
import { notFound } from "next/navigation";
import { PbDetail } from "@/components/r2/Pb";
import { R2 } from "@/lib/flags-r2";
import { currentUser } from "@/lib/supabase/server";
import { demoOn } from "@/lib/demo-mode-server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("r2PbTitle");

export const dynamic = "force-dynamic";

export default async function BudgetingOne({ params }: PageProps<"/budgeting/[ref]">) {
  if (!(await flagOrDemo(R2.budgeting))) notFound();
  const { ref } = await params;
  let signedIn = false;
  try { signedIn = !!(await currentUser()).user || (await demoOn()); } catch { /* signed out */ }
  return <PbDetail refId={ref} signedIn={signedIn} />;
}
