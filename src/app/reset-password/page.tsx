import Link from "next/link";
import ResetPasswordForm from "@/components/ResetPasswordForm";
import { dict, getLang } from "@/lib/i18n";
import { currentUser } from "@/lib/supabase/server";

/** Landing page of the "forgot password" email. Without the session that link creates, it asks for a new link instead of showing a form that cannot work. */
export default async function ResetPassword() {
  const t = dict[await getLang()];
  const { user } = await currentUser();
  return (
    <div className="space-y-4">
      <h1 className="jk-h1">{t.paResetTitle}</h1>
      {user ? <ResetPasswordForm /> : (
        <div role="status" className="space-y-2 rounded-xl border border-amber/50 bg-amber/10 p-4">
          <p>{t.paResetNoSession}</p>
          <Link href="/login" className="inline-flex min-h-11 items-center font-semibold text-civic underline underline-offset-2">{t.paResetAgain}</Link>
        </div>
      )}
    </div>
  );
}
