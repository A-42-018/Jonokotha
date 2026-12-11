import type { ReactNode } from "react";
import NoAccess from "@/components/ui/NoAccess";
import type { GovMembership } from "@/lib/auth";
import { guardGov } from "@/lib/guard";
import { dict, getLang } from "@/lib/i18n";

/** The guard of the publisher pages: step-up to two-step sign-in, and the active memberships of the account (see `guardGov` in guard.ts). */
export async function guardGovMember(path: string) {
  const g = await guardGov(path);
  return { memberships: g.memberships, denied: g.denied, user: g.user, actor: g.actor };
}

/**
 * The body a publisher page works on: one of the account's own bodies, never just one named in the address.
 * With several memberships the address may choose between them; an unknown or foreign slug falls back to the first.
 */
export function govBodyFor(memberships: GovMembership[], wanted?: string | null): GovMembership | null {
  if (memberships.length === 0) return null;
  return memberships.find((m) => m.bodySlug === wanted) ?? memberships[0];
}

/** Shared frame of the publisher pages: guard, no-access screen, title and lead. `body` gets the chosen membership. Same shape as `officePage`. */
export async function govPage(path: string, title: (t: (typeof dict)[keyof typeof dict]) => string, lead: ((t: (typeof dict)[keyof typeof dict]) => string) | null, body: (membership: GovMembership, all: GovMembership[]) => ReactNode, wanted?: string | null) {
  const t = dict[await getLang()];
  const { denied, memberships } = await guardGovMember(path);
  if (denied) return <NoAccess t={t} email={denied.email} role={denied.role} next={path} />;
  const m = govBodyFor(memberships, wanted)!;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-civic">{title(t)}</h1>
      {lead && <p className="text-muted">{lead(t)}</p>}
      {body(m, memberships)}
    </div>
  );
}
