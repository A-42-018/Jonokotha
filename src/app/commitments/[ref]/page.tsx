import { flagOrDemo } from "@/lib/demo-mode-server";
import { notFound } from "next/navigation";
import CommitmentDetail from "@/components/tracker/CommitmentDetail";
import { FLAGS } from "@/lib/flags";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("tkHeading");

export const dynamic = "force-dynamic";

export default async function CommitmentPage(props: PageProps<"/commitments/[ref]">) {
  if (!(await flagOrDemo(FLAGS.commitments))) notFound();
  const { ref } = await props.params;
  return <CommitmentDetail refId={ref} />;
}
