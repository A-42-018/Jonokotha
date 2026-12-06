import ThemesPublic from "@/components/themes/ThemesPublic";
import { getConstituencyId } from "@/lib/constituency-server";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { dict, getLang } from "@/lib/i18n";

export const dynamic = "force-dynamic";

/** WP 11 hero: what people say in public, grouped into themes by AI, approved by staff, every theme linked to its source texts. */
export default async function Themes() {
  const t = dict[await getLang()];
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.vtTitle}</h1>
      <p className="text-muted">{t.vtLead}</p>
      <p className="text-sm text-muted">{t.vtHow}</p>
      <ThemesPublic constituency={(await getConstituencyId()) ?? DEMO_CONSTITUENCY.id} />
    </div>
  );
}
