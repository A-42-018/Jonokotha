import { redirect } from "next/navigation";
import { mayOpenOfficePage } from "@/lib/landing";
import { mfaUrl } from "@/lib/mfa";
import { currentUser, type CurrentUser, type Role } from "@/lib/supabase/server";

/** Only same-site paths are allowed as a post-login destination (no open redirect). */
export function safeNext(next: unknown, fallback = "/report"): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : fallback;
}

export function loginUrl(path: string): string {
  return `/login?need=1&next=${encodeURIComponent(path)}`;
}

/**
 * Step-up (masterplan sections 5 and 18.1): staff, moderators and admins who still need a TOTP session go to /mfa and come back here.
 * The database decides (`mfa_ok()` is false only when enforcement is on, the account needs MFA and the session is not aal2),
 * so this never disagrees with the API's 403 `mfa_required`.
 */
async function stepUp(cu: CurrentUser, path: string) {
  if (!cu.isStaff) return;
  // A two-step (aal2) session always passes mfa_ok() (it is true when the token says aal2), so that case needs no trip to the database.
  if (cu.actor?.aal === "aal2") return;
  const { data } = await cu.sb.rpc("mfa_ok");
  if (data === false) redirect(mfaUrl(path));
}

/**
 * Route guard for office pages. Signed out: redirect to sign-in that returns here.
 * Signed in without an office role that has this page (see `mayOpenOfficePage`): `denied` carries who they are, so the page can render NoAccess.
 */
export async function guardStaff(path: string) {
  const cu = await currentUser();
  if (!cu.user) redirect(loginUrl(path));
  await stepUp(cu, path);
  const who = { platformRole: cu.actor?.role ?? "citizen", offices: cu.actor?.offices.map((o) => o.officeRole) ?? [] };
  const denied = cu.isStaff && mayOpenOfficePage(who, path) ? null : { email: cu.user.email ?? "", role: cu.role as Role };
  return { ...cu, user: cu.user, denied };
}

/**
 * Route guard for the moderation queue: moderators and admins (the queue API already serves both; the database limits moderators to it).
 * `currentUser` folds moderators into "citizen", so the platform role is read here. Moderators need MFA like admins once it is enforced.
 */
export async function guardModeration(path: string) {
  const cu = await currentUser();
  if (!cu.user) redirect(loginUrl(path));
  const { data: p } = await cu.sb.from("profiles").select("role").eq("id", cu.user.id).maybeSingle();
  const allowed = p?.role === "admin" || p?.role === "moderator";
  if (allowed) {
    const { data } = await cu.sb.rpc("mfa_ok");
    if (data === false) redirect(mfaUrl(path));
  }
  const denied = allowed ? null : { email: cu.user.email ?? "", role: cu.role as Role };
  return { ...cu, user: cu.user, denied };
}

/** Route guard for admin pages: signed out goes to sign-in; staff or citizens get `denied` (render NoAccess). */
export async function guardAdmin(path: string) {
  const cu = await currentUser();
  if (!cu.user) redirect(loginUrl(path));
  await stepUp(cu, path);
  const denied = cu.role === "admin" ? null : { email: cu.user.email ?? "", role: cu.role as Role };
  return { ...cu, user: cu.user, denied };
}

/**
 * Route guard for publisher pages (NT-G2). Signed out: sign-in that returns here. A signed-in account without an active publisher membership gets `denied`.
 * Step-up: a publisher who has no two-step (aal2) session goes to /mfa and comes back, while the setting gov_publish_requires_mfa is true. This is asked of
 * the database (`gov_mfa_ok`), independent of enforce_mfa, so the page never disagrees with the 403 `mfa_required` that publishing answers with.
 */
export async function guardGov(path: string) {
  const cu = await currentUser();
  if (!cu.user) redirect(loginUrl(path));
  const memberships = cu.actor?.gov ?? [];
  if (memberships.length > 0) {
    const { data } = await cu.sb.rpc("gov_mfa_ok");
    if (data === false) redirect(mfaUrl(path));
  }
  const denied = memberships.length > 0 ? null : { email: cu.user.email ?? "", role: cu.role as Role };
  return { ...cu, user: cu.user, memberships, denied };
}
