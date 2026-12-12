import type { Actor } from "@/lib/auth";
import { homeRoles, type HomeRole } from "@/lib/landing";

/**
 * The "Signed in as: role, area" label of the header (R3). Roles come from the actor loaded from the database; a plain citizen has none (the account
 * menu already says "Citizen"). `areaKey` is the key of the office the person works in (an office role only; an administrator or moderator has no area).
 */
export interface SignedAs { role: HomeRole; areaKey: string | null }

export function signedAs(actor: Actor | null, preferredArea: string | null): SignedAs | null {
  if (!actor) return null;
  const role = homeRoles({ platformRole: actor.role, offices: actor.offices.map((o) => o.officeRole) })[0];
  if (!role) return null;
  const office = actor.offices.filter((o) => o.officeRole === role);
  if (office.length === 0) return { role, areaKey: null };
  const keys = office.map((o) => o.constituencyKey).filter(Boolean);
  return { role, areaKey: preferredArea && keys.includes(preferredArea) ? preferredArea : keys[0] ?? null };
}

/** "Case officer, Dhaka-1" or just "Moderator". */
export const signedAsText = (roleName: string, area: string | null) => (area ? `${roleName}, ${area}` : roleName);
