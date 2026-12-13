import DemoSettings from "@/components/demo/DemoSettings";
import SettingsPanel from "@/components/me/SettingsPanel";
import { ResetDisplayButton } from "@/components/me/DeviceChoices";
import { FLAGS } from "@/lib/flags";
import { dict, getLang } from "@/lib/i18n";
import { safeStatusUrl } from "@/lib/notifications-api";
import { currentUser } from "@/lib/supabase/server";
import { demoText } from "@/lib/demo/text";
import { demoOn } from "@/lib/demo-mode-server";
import { getArea } from "@/lib/constituency-server";
import { accountLabel } from "@/lib/accountLabel";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("stTitle");

export const dynamic = "force-dynamic";

export default async function Settings() {
  const lang = await getLang();
  const t = dict[lang];
  let email: string | null = null;
  let role: string | null = null;
  try { const cu = await currentUser(); email = accountLabel(cu.user, t.account); role = cu.user ? cu.role : null; } catch { /* signed out */ }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="jk-h1">{t.stTitle}</h1>
          <p className="mt-1 text-muted">{t.seLead}</p>
        </div>
        <ResetDisplayButton />
      </div>
      <SettingsPanel sample={!email && (await demoOn()) ? demoText.account[lang] : undefined} area={await getArea()} email={email} role={role} statusUrl={safeStatusUrl(process.env.NEXT_PUBLIC_STATUS_URL)} govNoticeLabel={FLAGS.notices ? t.ntcMuteGov : undefined} />
      <DemoSettings lang={lang} />
    </div>
  );
}
