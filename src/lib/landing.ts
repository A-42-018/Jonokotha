import type { OfficeRole, PlatformRole } from "@/lib/auth";

/**
 * Where a person goes after signing in (R3 of the role-login plan). One pure function holds the rule so the sign-in forms, the auth callback,
 * the demo login and an already-signed-in visit to /login all agree. The facts come from the database (profiles.role and office_members),
 * never from the door the person clicked or from the request.
 */

/** A home a person can work from. A citizen is not listed here: every account is also a citizen and can always open /me. */
export type HomeRole = "admin" | "moderator" | "mp" | "office_manager" | "case_officer" | "agency_liaison";

/** Highest first: this order decides which home is offered first. */
const ORDER: readonly HomeRole[] = ["admin", "moderator", "mp", "office_manager", "case_officer", "agency_liaison"];

export const HOME: Record<HomeRole | "citizen", string> = {
  citizen: "/me",
  admin: "/admin",
  moderator: "/admin/moderation",
  mp: "/office",
  office_manager: "/office",
  case_officer: "/office/mine",
  agency_liaison: "/office/agency",
};

export const PUBLISHER_HOME = "/publish";

export interface Who { platformRole: PlatformRole; offices: readonly OfficeRole[]; /** Holds an active publisher membership of a government body. */ publisher?: boolean }

/** The office pages of the two narrow jobs; an MP, an office manager and an admin see the whole office. The side menu and the page guard both use this. */
const OFFICE_PAGES: Partial<Record<OfficeRole, readonly string[]>> = {
  case_officer: ["/office", "/office/mine", "/office/issues", "/office/map", "/office/help"],
  // Engineer office work orders (migration 0320): a liaison of an executes_work agency also works from /engineer.
  agency_liaison: ["/office/agency", "/office/help", "/engineer"],
};
/** One case (/office/JK-…): every office role may open it, and the page shows only what the database lets them read and do. */
const CASE_PATH = /^\/office\/[A-Z]{2,}-/;

/** May this account open this office page? A UI and guard rule only: the database decides what the page can read or change. */
export function mayOpenOfficePage(w: Who, path: string): boolean {
  if (w.platformRole === "admin") return true;
  if (w.platformRole !== "staff") return false;
  if (CASE_PATH.test(path)) return w.offices.length > 0;
  return w.offices.some((r) => !OFFICE_PAGES[r] || OFFICE_PAGES[r]!.includes(path));
}

/** The working roles this account really holds, highest first. Empty for a plain citizen. */
export function homeRoles(w: Who): HomeRole[] {
  const held = new Set<HomeRole>();
  if (w.platformRole === "admin") held.add("admin");
  if (w.platformRole === "moderator") held.add("moderator");
  // Office roles only count on a staff (or admin) account: the database sets profiles.role = staff when an office invitation is accepted.
  if (w.platformRole === "staff" || w.platformRole === "admin") for (const r of w.offices) held.add(r);
  return ORDER.filter((r) => held.has(r));
}

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);
const pathOf = (to: string) => to.split(/[?#]/)[0];

/** May this account open `to`? Coarse, by area, and it mirrors the page guards (guardStaff, guardModeration, guardAdmin); the page and the database still decide. */
export function canOpen(w: Who, to: string): boolean {
  const p = pathOf(to);
  if (under(p, "/admin/moderation")) return w.platformRole === "admin" || w.platformRole === "moderator";
  if (under(p, "/admin")) return w.platformRole === "admin";
  if (under(p, "/office")) return mayOpenOfficePage(w, p);
  if (p === "/engineer") return mayOpenOfficePage(w, p);
  return true;
}

/** A destination worth honouring: a same-site path that is not the sign-in plumbing itself (no loops). */
function explicit(next: string | null | undefined): string | null {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  const p = pathOf(next);
  if (p === "/" || under(p, "/login") || under(p, "/auth")) return null;
  return next;
}

export type Landing = { kind: "go"; to: string } | { kind: "choose"; options: { role: HomeRole; to: string }[] };

/**
 * `next` is a destination the person was heading for (a deep link); it is kept only when this account can open it.
 * `as` is a role the person picked on the "continue as" screen; it counts only if the account really holds it.
 * Roles that share a home (an MP and an office manager both start at /office) are one choice.
 */
export function resolveLanding(w: Who, next?: string | null, as?: string | null): Landing {
  const want = explicit(next);
  if (want && canOpen(w, want)) return { kind: "go", to: want };
  const roles = homeRoles(w);
  const picked = roles.find((r) => r === as);
  if (picked) return { kind: "go", to: HOME[picked] };
  const options: { role: HomeRole; to: string }[] = [];
  for (const role of roles) if (!options.some((o) => o.to === HOME[role])) options.push({ role, to: HOME[role] });
  // A publisher has no office home; the publishing pages are their workplace.
  if (options.length === 0) return { kind: "go", to: w.publisher ? PUBLISHER_HOME : HOME.citizen };
  if (options.length === 1) return { kind: "go", to: options[0].to };
  return { kind: "choose", options };
}

/** The address the sign-in forms send people to once a session exists; the server route applies `resolveLanding` with the real roles. */
export function landingUrl(next?: string | null): string {
  const n = explicit(next);
  return n ? `/auth/landing?next=${encodeURIComponent(n)}` : "/auth/landing";
}

export type Door = "citizen" | "office" | "platform";

/** Which door of /login to open: the one asked for (`?door=`), else the one a deep link points at (/admin: platform, /office: office), else citizen. */
export function doorFor(door: unknown, next: string): Door {
  if (door === "citizen" || door === "office" || door === "platform") return door;
  const p = pathOf(next);
  if (under(p, "/admin")) return "platform";
  if (under(p, "/office")) return "office";
  return "citizen";
}

/** The 48-character invitation code inside a pasted link or a bare code, lower-cased; null when there is none. */
export function inviteTokenFrom(text: string): string | null {
  return /(?<![0-9a-f])[0-9a-f]{48}(?![0-9a-f])/i.exec(text.trim())?.[0].toLowerCase() ?? null;
}
