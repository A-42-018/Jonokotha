import Link from "next/link";
import NotificationList from "@/components/citizen/NotificationList";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { loginUrl } from "@/lib/guard";
import { dict, getLang } from "@/lib/i18n";
import { currentUser } from "@/lib/supabase/server";
import { demoOn } from "@/lib/demo-mode-server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("ntTitle");

export const dynamic = "force-dynamic";

export default async function Notifications() {
  const t = dict[await getLang()];
  let signedIn = false;
  try { signedIn = !!(await currentUser()).user || (await demoOn()); } catch { /* signed out */ }
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="jk-h1">{t.ntTitle}</h1>
        <p className="text-muted">{t.nfLead}</p>
      </div>
      {signedIn ? <NotificationList /> : (
        <div className="jk-card flex flex-wrap items-center justify-between gap-3 p-5">
          <p>{t.ntNeedsSignIn}</p>
          <Link href={loginUrl("/notifications")} className={cx(buttonClass(), "!rounded-full")}>{t.signIn}</Link>
        </div>
      )}
      <div className="jk-amber-soft flex flex-wrap items-center justify-between gap-x-4 rounded-2xl px-4 py-2 text-sm">
        <p>{t.nfPush}</p>
        <Link href="/settings" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">{t.nfSettings}</Link>
      </div>
    </div>
  );
}
