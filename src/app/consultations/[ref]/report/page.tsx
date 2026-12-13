import { flagOrDemo } from "@/lib/demo-mode-server";
import { notFound } from "next/navigation";
import ConsultationReport from "@/components/consult/ConsultationReport";
import { FLAGS } from "@/lib/flags";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("coTitle");

export const dynamic = "force-dynamic";

/** "আপনারা বললেন, যা করা হলো": the published report of one consultation. */
export default async function Report({ params }: PageProps<"/consultations/[ref]/report">) {
  if (!(await flagOrDemo(FLAGS.consultations))) notFound();
  const { ref } = await params;
  const t = dict[await getLang()];
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.rpTitle}</h1>
      <ConsultationReport refId={ref} />
    </div>
  );
}
