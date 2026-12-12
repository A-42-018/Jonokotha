import Link from "next/link";
import { HelpIcon } from "@/components/help/HelpParts";
import { btnPrimary } from "./State";
import SwitchAccount from "./SwitchAccount";
import type { Dict } from "@/lib/i18n";
import type { Role } from "@/lib/supabase/server";

export function roleLabel(t: Dict, role: Role) {
  return role === "admin" ? t.roleAdmin : role === "staff" ? t.staffRole : t.roleCitizen;
}

/** Signed in, wrong role. One centred card: why the page is closed, who is signed in, and a way to switch accounts. */
export default function NoAccess({ t, email, role, next = "/office", moderator = false }: { t: Dict; email?: string; role?: Role; next?: string; moderator?: boolean }) {
  const admin = next === "/admin" || next.startsWith("/admin/");
  return (
    <section className="jk-card mx-auto my-6 flex max-w-lg flex-col items-center gap-4 p-6 text-center sm:p-8">
      <span aria-hidden className="jk-amber-soft flex size-16 items-center justify-center rounded-full"><HelpIcon name="lock" className="size-8" /></span>
      <h1 className="jk-h1">{t.stNoAccessTitle}</h1>
      <p className="text-muted">{admin ? t.b7NoAccessAdmin : t.stNoAccessBody}</p>
      {email && role && (
        <p className="jk-sand w-full rounded-2xl px-4 py-3 text-sm">
          {t.naSignedInAs} <span className="block break-all font-semibold">{email}</span> {t.naRoleLine} <span className="font-semibold">{roleLabel(t, role)}</span>
        </p>
      )}
      {moderator && <p className="jk-amber-soft w-full rounded-2xl px-4 py-3 text-sm">{t.naModerator}</p>}
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        {moderator && <Link href="/admin/moderation" className={btnPrimary}>{t.naModeratorGo}</Link>}
        <Link href="/" className={btnPrimary}>{t.stGoHome}</Link>
        {email && <SwitchAccount next={next} />}
      </div>
    </section>
  );
}
