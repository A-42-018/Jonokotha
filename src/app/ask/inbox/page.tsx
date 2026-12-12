import Link from "next/link";
import AskInbox from "@/components/ask/AskInbox";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { dict, getLang } from "@/lib/i18n";
import { loginUrl } from "@/lib/guard";
import { currentUser } from "@/lib/supabase/server";
import { demoOn } from "@/lib/demo-mode-server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("askInboxTitle");

export const dynamic = "force-dynamic";

export default async function Inbox() {
  const t = dict[await getLang()];
  let signedIn = false;
  try { signedIn = !!(await currentUser()).user || (await demoOn()); } catch { /* signed out */ }
  if (!signedIn) {
    return (
      <div className="space-y-3 text-center">
        <h1 className="jk-h1">{t.askInboxTitle}</h1>
        <p>{t.askNeedsSignIn}</p>
        <Link href={loginUrl("/ask/inbox")} className={buttonClass()}>{t.signIn}</Link>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="jk-h1">{t.askInboxTitle}</h1>
          <p className="text-muted">{t.askInboxLead}</p>
        </div>
        <Link href="/ask" className={cx(buttonClass(), "!rounded-full")}><span aria-hidden>+</span> {t.askBackAsk}</Link>
      </div>
      <AskInbox />
    </div>
  );
}
