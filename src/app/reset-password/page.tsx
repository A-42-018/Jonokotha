import Link from "next/link";
import { HelpIcon } from "@/components/help/HelpParts";
import ResetPasswordForm from "@/components/ResetPasswordForm";
import { buttonClass } from "@/components/ui/Button";
import CentreCard from "@/components/ui/CentreCard";
import { cx } from "@/components/ui/cx";
import { dict, getLang } from "@/lib/i18n";
import { currentUser } from "@/lib/supabase/server";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("paResetTitle");

/** Landing page of the "forgot password" email. Without the session that link creates, it asks for a new link instead of showing a form that cannot work. */
export default async function ResetPassword() {
  const t = dict[await getLang()];
  const { user } = await currentUser();
  return (
    <CentreCard icon="key" title={t.paResetTitle} lead={user ? t.auResetLead : undefined}>
      {user ? <ResetPasswordForm /> : (
        <div role="status" className="jk-amber-soft flex flex-col items-center gap-3 rounded-xl p-4 text-center">
          <p className="flex items-start gap-2"><HelpIcon name="clock" className="mt-0.5 size-5" />{t.paResetNoSession}</p>
          <Link href="/login" className={cx(buttonClass({ variant: "secondary" }), "!rounded-full")}>{t.paResetAgain}</Link>
        </div>
      )}
    </CentreCard>
  );
}
