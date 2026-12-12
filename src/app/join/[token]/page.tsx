import type { Metadata } from "next";
import Link from "next/link";
import JoinAccept from "@/components/join/JoinAccept";
import { buttonClass } from "@/components/ui/Button";
import { fill } from "@/components/ui/cx";
import State from "@/components/ui/State";
import SwitchAccount from "@/components/ui/SwitchAccount";
import { dict, getLang } from "@/lib/i18n";
import { isToken, joinScreen, maskEmail, NO_INVITATION, readInvitation, type InvitationView } from "@/lib/invitation-view";
import { fmtDay } from "@/lib/format";
import { currentUser } from "@/lib/supabase/server";

// The link carries a secret: no search indexing, and no Referer sent to anything this page links to.
export async function generateMetadata(): Promise<Metadata> {
  const t = dict[await getLang()];
  return { title: `${t.rjTitle} — ${t.appName}`, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

const ROLE: Record<string, "rcxRole_mp" | "rcxRole_office_manager" | "rcxRole_case_officer" | "rcxRole_agency_liaison" | "rcxRole_moderator" | "rcxRole_admin"> = {
  mp: "rcxRole_mp", office_manager: "rcxRole_office_manager", case_officer: "rcxRole_case_officer", agency_liaison: "rcxRole_agency_liaison", moderator: "rcxRole_moderator", admin: "rcxRole_admin",
};

/** An invitation to join an office or the platform team. Opened from the emailed link; reads the invitation and shows the state it is in. */
export default async function Join({ params }: PageProps<"/join/[token]">) {
  const lang = await getLang();
  const t = dict[lang];
  const { token } = await params;
  const inv: InvitationView = isToken(token) ? await readInvitation(token).catch(() => NO_INVITATION) : NO_INVITATION;
  let viewer: { email: string | null; platformRole: string } | null = null;
  try {
    const cu = await currentUser();
    if (cu.user) viewer = { email: cu.user.email ?? null, platformRole: cu.actor?.role ?? "citizen" };
  } catch { /* database unreachable: treated as signed out */ }
  const screen = joinScreen(inv, viewer);
  const home = <Link href="/" className={buttonClass({ variant: "secondary" })}>{t.rjHome}</Link>;
  const here = `/join/${token}`;

  if (screen === "unknown") return <State kind="notFound" title={t.rjUnknownTitle} body={t.rjUnknownBody}>{home}</State>;
  if (screen === "expired") return <State kind="expired" title={t.rjExpiredTitle} body={t.rjExpiredBody}>{home}</State>;
  if (screen === "used") return <State kind="expired" title={t.rjUsedTitle} body={t.rjUsedBody}><Link href="/auth/landing" className={buttonClass({ variant: "primary" })}>{t.rjGoHome}</Link></State>;
  if (screen === "revoked") return <State kind="expired" title={t.rjRevokedTitle} body={t.rjRevokedBody}>{home}</State>;
  if (screen === "wrong_account") {
    return <State kind="noAccess" title={t.rjWrongTitle} body={fill(t.rjWrongBody, { email: viewer?.email ?? "" })}><SwitchAccount next={here} /></State>;
  }
  if (screen === "cannot") return <State kind="noAccess" title={t.rjCannotTitle} body={t.rjCannotBody}>{home}</State>;

  // valid: the details, then either sign-in (signed out) or the accept button (the right account).
  const area = lang === "bn" ? inv.areaBn : inv.areaEn;
  const agency = lang === "bn" ? inv.agencyBn : inv.agencyEn;
  const role = inv.role && ROLE[inv.role] ? t[ROLE[inv.role]] : inv.role ?? "";
  const rows: [string, string][] = [
    [t.rjRole, role],
    ...(area ? [[t.rjArea, area] as [string, string]] : []),
    ...(agency ? [[t.rjAgency, agency] as [string, string]] : []),
    [t.rjInviter, inv.inviter ?? t.rjInviterUnknown],
    [t.rjEmail, maskEmail(inv.email ?? "")],
    ...(inv.expiresAt ? [[t.rjValidUntil, fmtDay(inv.expiresAt, lang)] as [string, string]] : []),
  ];
  return (
    <section aria-labelledby="join-h" className="jk-card mx-auto my-4 max-w-lg space-y-4 p-5 sm:p-8">
      <h1 id="join-h" className="jk-h1 text-brand-deep">{inv.kind === "platform" ? t.rjPlatformInvite : t.rjOfficeInvite}</h1>
      <dl className="jk-sand divide-y divide-line/40 rounded-2xl px-4">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:justify-between sm:gap-4">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="font-semibold sm:text-end" dir="auto">{v}</dd>
          </div>
        ))}
      </dl>
      {screen === "sign_in" ? (
        <>
          <p className="text-muted">{t.rjSignInHint}</p>
          <Link href={`/login?door=citizen&next=${encodeURIComponent(here)}`} className={buttonClass({ variant: "primary", full: true })}>{t.rjSignIn}</Link>
        </>
      ) : (
        <JoinAccept token={token} kind={inv.kind ?? "office"} />
      )}
    </section>
  );
}
