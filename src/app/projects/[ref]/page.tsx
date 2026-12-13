import ProjectDetail from "@/components/projects/ProjectDetail";
import { R2 } from "@/lib/flags-r2";
import { loginUrl } from "@/lib/guard";
import { currentUser } from "@/lib/supabase/server";
import { demoOn } from "@/lib/demo-mode-server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("pjTitle");

export const dynamic = "force-dynamic";

/** One public project with milestones, citizen check-ins and follow, from GET /api/v1/projects/{ref}. With the budget flag on, a link to the figures quoted for it. */
export default async function ProjectPage(props: PageProps<"/projects/[ref]">) {
  const { ref } = await props.params;
  let signedIn = false;
  try { signedIn = !!(await currentUser()).user || (await demoOn()); } catch { /* signed out */ }
  const budgetHref = R2.budget ? `/budget?project=${encodeURIComponent(ref)}` : undefined;
  return <ProjectDetail refId={ref} signedIn={signedIn} loginHref={loginUrl(`/projects/${ref}`)} budgetHref={budgetHref} />;
}
