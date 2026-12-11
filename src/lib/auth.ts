import type { SupabaseClient } from "@supabase/supabase-js";

/** Platform roles (profiles.role). Office roles live in office_members.office_role and apply per constituency. */
export type PlatformRole = "citizen" | "staff" | "moderator" | "admin";
export type OfficeRole = "case_officer" | "office_manager" | "mp" | "agency_liaison";
export type OfficeAction = "view" | "acknowledge" | "assign" | "request_information" | "forward" | "update" | "resolve" | "close" | "decide" | "view_analytics" | "publish" | "approve" | "delegate";

/** Publisher roles of a government body (migration 0303, gov_members.gov_role) and what they may do (gov_permissions). */
export type GovRole = "editor" | "approver" | "viewer";
export type GovAction = "view" | "draft" | "submit" | "return" | "publish" | "withdraw" | "correct" | "view_stats";
export const GOV_ROLES: readonly GovRole[] = ["editor", "approver", "viewer"];
export const GOV_ACTIONS: readonly GovAction[] = ["view", "draft", "submit", "return", "publish", "withdraw", "correct", "view_stats"];

export interface Membership { constituencyId: string; constituencyKey: string; officeRole: OfficeRole }
/** An ACTIVE publisher membership of the signed-in account (pending, suspended and removed ones are not loaded). */
export interface GovMembership { bodyId: string; bodySlug: string; govRole: GovRole }
/** `gov` is optional so callers that only deal with offices need not set it; absent means no publisher memberships. */
export interface Actor { id: string; role: PlatformRole; offices: Membership[]; aal: "aal1" | "aal2"; gov?: GovMembership[] }

/**
 * Permission matrix (masterplan §5). `assignedOnly` = only on issues assigned to the actor.
 * Must equal the office_permissions table in migration 0006; tests/db/roles.test.ts compares them.
 */
export const OFFICE_PERMISSIONS: Record<OfficeRole, Partial<Record<OfficeAction, { assignedOnly: boolean }>>> = {
  office_manager: {
    view: { assignedOnly: false }, acknowledge: { assignedOnly: false }, assign: { assignedOnly: false },
    request_information: { assignedOnly: false }, forward: { assignedOnly: false }, update: { assignedOnly: false },
    resolve: { assignedOnly: false }, close: { assignedOnly: false }, decide: { assignedOnly: false }, view_analytics: { assignedOnly: false }, publish: { assignedOnly: false }, delegate: { assignedOnly: false },
  },
  mp: { view: { assignedOnly: false }, view_analytics: { assignedOnly: false }, publish: { assignedOnly: false }, approve: { assignedOnly: false }, delegate: { assignedOnly: false } },
  case_officer: { view: { assignedOnly: true }, request_information: { assignedOnly: true }, update: { assignedOnly: true } },
  agency_liaison: { view: { assignedOnly: true }, update: { assignedOnly: true } },
};

/**
 * Publisher permission matrix (migration 0303). `needsMfa` = a two-step (aal2) session is needed while the setting gov_publish_requires_mfa is true.
 * Must equal the gov_permissions table; tests/db/roles.test.ts compares them.
 */
export const GOV_PERMISSIONS: Record<GovRole, Partial<Record<GovAction, { needsMfa: boolean }>>> = {
  viewer: { view: { needsMfa: false }, view_stats: { needsMfa: false } },
  editor: { view: { needsMfa: false }, draft: { needsMfa: false }, submit: { needsMfa: false }, view_stats: { needsMfa: false } },
  approver: {
    view: { needsMfa: false }, draft: { needsMfa: false }, submit: { needsMfa: false }, return: { needsMfa: false }, view_stats: { needsMfa: false },
    publish: { needsMfa: true }, withdraw: { needsMfa: true }, correct: { needsMfa: true },
  },
};

/** Roles that must use MFA once `enforce_mfa` is on (migration 0006, app_settings; 0303 adds active publishers). */
export function mfaRequired(a: Actor) {
  return a.role === "moderator" || a.role === "admin" || a.offices.some((o) => o.officeRole === "mp") || (a.gov?.length ?? 0) > 0;
}

/** Why a publisher action is refused, or "ok". Mirrors the database function gov_can_explain(); the database stays the authority. */
export function govCheck(a: Actor | null, bodyId: string, action: GovAction, requireMfa = true): "ok" | "no_permission" | "mfa_required" {
  if (!a) return "no_permission";
  if (a.role === "admin") return action === "view" || action === "view_stats" ? "ok" : "no_permission";
  if (a.role !== "staff") return "no_permission";
  const m = a.gov?.find((g) => g.bodyId === bodyId);
  const rule = m ? GOV_PERMISSIONS[m.govRole][action] : undefined;
  if (!rule) return "no_permission";
  return rule.needsMfa && requireMfa && a.aal !== "aal2" ? "mfa_required" : "ok";
}
export const govCan = (a: Actor | null, bodyId: string, action: GovAction, requireMfa = true) => govCheck(a, bodyId, action, requireMfa) === "ok";

export function mfaOk(a: Actor, enforce: boolean) {
  return !enforce || !mfaRequired(a) || a.aal === "aal2";
}

/**
 * May this actor perform `action` on an issue of `constituencyId`, currently assigned to `assignedTo`?
 * Mirrors the database function office_can(); the database remains the authority (RLS), this gives clean 403s.
 */
export function can(a: Actor | null, action: OfficeAction, issue: { constituencyId: string | null; assignedTo?: string | null }, enforceMfa = false) {
  if (!a || !mfaOk(a, enforceMfa)) return false;
  if (a.role === "admin") return true;
  if (a.role !== "staff" || !issue.constituencyId) return false;
  return a.offices.some((o) => {
    if (o.constituencyId !== issue.constituencyId) return false;
    const rule = OFFICE_PERMISSIONS[o.officeRole][action];
    return !!rule && (!rule.assignedOnly || issue.assignedTo === a.id);
  });
}

type ProfileRow = { role: string; account_status: string } | null;
type MemberRow = { constituency_id: string; office_role: string; constituencies: unknown };
type GovRow = { gov_body_id: string; gov_role: string; gov_bodies: unknown };

/** The profile, the active office memberships and the active publisher memberships of a user, fetched side by side (one round trip of waiting). */
export async function fetchActorRows(sb: SupabaseClient, userId: string): Promise<{ profile: ProfileRow; members: MemberRow[]; gov: GovRow[] }> {
  const [{ data: p }, { data: m }, { data: g }] = await Promise.all([
    sb.from("profiles").select("role,account_status").eq("id", userId).maybeSingle(),
    sb.from("office_members").select("constituency_id,office_role,status,constituencies(key)").eq("user_id", userId).eq("status", "active"),
    // Own rows only (RLS); the body is readable for an active member, so a pending or suspended one simply has no body here and is left out.
    sb.from("gov_members").select("gov_body_id,gov_role,gov_bodies(slug)").eq("user_id", userId).eq("status", "active"),
  ]);
  return { profile: p as ProfileRow, members: (m ?? []) as MemberRow[], gov: (g ?? []) as GovRow[] };
}

/** Builds the actor from rows read by `fetchActorRows`; null for a missing or inactive account. */
export function actorFromRows(userId: string, aal: Actor["aal"], { profile: p, members, gov = [] }: { profile: ProfileRow; members: MemberRow[]; gov?: GovRow[] }): Actor | null {
  if (!p || p.account_status !== "active") return null;
  const offices = members.map((r) => ({
    constituencyId: r.constituency_id,
    constituencyKey: ((r.constituencies as { key: string } | null)?.key) ?? "",
    officeRole: r.office_role as OfficeRole,
  }));
  const govMemberships = p.role === "staff"
    ? gov.flatMap((r): GovMembership[] => {
        const slug = (r.gov_bodies as { slug: string } | null)?.slug;
        return slug && GOV_ROLES.includes(r.gov_role as GovRole) ? [{ bodyId: r.gov_body_id, bodySlug: slug, govRole: r.gov_role as GovRole }] : [];
      })
    : [];
  return { id: userId, role: p.role as PlatformRole, offices, aal, ...(govMemberships.length ? { gov: govMemberships } : {}) };
}

/** Loads the actor from the session user (identity never comes from the request body). */
export async function loadActor(sb: SupabaseClient, userId: string, aal: Actor["aal"] = "aal1"): Promise<Actor | null> {
  return actorFromRows(userId, aal, await fetchActorRows(sb, userId));
}
