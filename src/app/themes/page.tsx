import { HelpIcon } from "@/components/help/HelpParts";
import ThemesPublic from "@/components/themes/ThemesPublic";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("vtTitle");

export const dynamic = "force-dynamic";

/** WP 11 hero: what people say in public, grouped into themes by AI, approved by staff, every theme linked to its source texts. */
export default async function Themes() {
  const t = dict[await getLang()];
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="jk-h1">{t.vtTitle}</h1>
        <p className="text-muted">{t.vtLead}</p>
      </div>
      <p className="jk-mint flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm">
        <HelpIcon name="spark" className="mt-0.5 size-5" />
        <span><strong>{t.b5VtRule}</strong> {t.vtHow}</span>
      </p>
      <ThemesPublic constituency={(await getConstituencyId()) ?? DEMO_CONSTITUENCY.id} />
    </div>
  );
}
