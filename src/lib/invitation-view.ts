import { createHash } from "node:crypto";
import { serviceClient } from "@/lib/supabase/service";

/**
 * Reading an invitation for the /join/[token] page (R2). The token is a 192-bit secret that only the invited person holds; the database stores
 * its SHA-256 only, so the lookup hashes it the same way the accept functions do. This READS only: accepting stays in the existing
 * routes (invitations/accept and invitations/platform/accept), whose security rules (matching confirmed email, single use, audit) are untouched.
 */

export type InvitationKind = "office" | "platform";
export type InvitationState = "valid" | "expired" | "used" | "revoked" | "unknown";

export interface InvitationView {
  state: InvitationState;
  kind: InvitationKind | null;
  /** office_role for an office invitation; moderator or admin for a platform one. */
  role: string | null;
  areaBn: string | null; areaEn: string | null;
  agencyBn: string | null; agencyEn: string | null;
  inviter: string | null;
  expiresAt: string | null;
  /** The invited address, lower-cased. Used on the server to compare with the signed-in account; only `maskedEmail` is shown. */
  email: string | null;
}

export const NO_INVITATION: InvitationView = { state: "unknown", kind: null, role: null, areaBn: null, areaEn: null, agencyBn: null, agencyEn: null, inviter: null, expiresAt: null, email: null };

export const isToken = (t: unknown): t is string => typeof t === "string" && /^[0-9a-f]{48}$/.test(t);

/** "ab•••@example.org": enough for the person to recognise their address, not enough for anyone else to learn it. */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "•••";
  return `${name.slice(0, Math.min(2, name.length))}•••@${domain}`;
}

/** The state of an invitation row at `now`. */
export function stateOf(status: string, expiresAt: string, now: number): InvitationState {
  if (status === "accepted") return "used";
  if (status === "revoked") return "revoked";
  if (status !== "pending") return "unknown";
  return Date.parse(expiresAt) > now ? "valid" : "expired";
}

type Named = { name_bn: string; name_en: string } | null;
type OfficeRow = { email: string; office_role: string; status: string; expires_at: string; invited_by: string | null; constituencies: Named; agencies: Named };
type PlatformRow = { email: string; role: string; status: string; expires_at: string; invited_by: string | null };

export async function readInvitation(token: string, now = Date.now()): Promise<InvitationView> {
  if (!isToken(token)) return NO_INVITATION;
  const sb = serviceClient();
  if (!sb) return NO_INVITATION;
  const hash = createHash("sha256").update(token).digest("hex");
  const inviterOf = async (id: string | null) => {
    if (!id) return null;
    const { data } = await sb.from("profiles").select("display_name").eq("id", id).maybeSingle();
    return (data?.display_name as string | null)?.trim() || null;
  };
  const { data: o } = await sb.from("office_invitations")
    .select("email,office_role,status,expires_at,invited_by,constituencies(name_bn,name_en),agencies(name_bn,name_en)")
    .eq("token_hash", hash).maybeSingle();
  if (o) {
    const r = o as unknown as OfficeRow;
    return {
      state: stateOf(r.status, r.expires_at, now), kind: "office", role: r.office_role,
      areaBn: r.constituencies?.name_bn ?? null, areaEn: r.constituencies?.name_en ?? null,
      agencyBn: r.agencies?.name_bn ?? null, agencyEn: r.agencies?.name_en ?? null,
      inviter: await inviterOf(r.invited_by), expiresAt: r.expires_at, email: r.email.toLowerCase(),
    };
  }
  const { data: p } = await sb.from("platform_invitations").select("email,role,status,expires_at,invited_by").eq("token_hash", hash).maybeSingle();
  if (p) {
    const r = p as unknown as PlatformRow;
    return { ...NO_INVITATION, state: stateOf(r.status, r.expires_at, now), kind: "platform", role: r.role, inviter: await inviterOf(r.invited_by), expiresAt: r.expires_at, email: r.email.toLowerCase() };
  }
  return NO_INVITATION;
}

export interface Viewer { email: string | null; platformRole: string }

export type JoinScreen = "unknown" | "expired" | "used" | "revoked" | "sign_in" | "wrong_account" | "cannot" | "ready";

/**
 * Which screen the person sees. `viewer` is null when signed out. The same checks as the accept functions, so the page does not offer a button that
 * the database would refuse: office invitations are for citizen or staff accounts, platform invitations for citizen accounts, and the email must match.
 * The database still decides when the button is pressed.
 */
export function joinScreen(inv: InvitationView, viewer: Viewer | null): JoinScreen {
  if (inv.state !== "valid") return inv.state;
  if (!viewer) return "sign_in";
  if (!viewer.email || viewer.email.toLowerCase() !== inv.email) return "wrong_account";
  const ok = inv.kind === "platform" ? viewer.platformRole === "citizen" : viewer.platformRole === "citizen" || viewer.platformRole === "staff";
  return ok ? "ready" : "cannot";
}
