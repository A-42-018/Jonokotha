import { FLAGS } from "./flags";
import type { HomeRole } from "./landing";

/** One place for citizen navigation (masterplan 6.1 and 6.2), used by the desktop top bar and the "more" lists. */
export interface NavItem { href: string; key: "navHome" | "navArea" | "navProjects" | "navIdeas" | "navAskMp" | "navFindMp" | "navPolls" | "navHelp" | "navConsult" | "navTerms" | "navAbout" | "navCommit" | "navPriority" | "navNotices" | "officeCta" | "rnIssues" | "rnQuestions" | "rnIdeas" | "rnMine" | "rnMap" | "rnAgency" | "rnAdmin" | "rnUsers" | "rnVerify" | "rnModeration" | "rnPublish" }

/** The working role a menu is built for; null is a citizen or a visitor. */
export type MenuRole = HomeRole | "publisher" | null;

export function primaryNav(flags: { consultations: boolean; notices?: boolean } = FLAGS): NavItem[] {
  return [
    { href: "/", key: "navHome" },
    { href: "/area", key: "navArea" },
    ...(flags.notices ? [{ href: "/notices", key: "navNotices" } as NavItem] : []),
    { href: "/projects", key: "navProjects" },
    { href: "/ideas", key: "navIdeas" },
    { href: "/ask", key: "navAskMp" },
    { href: "/mp", key: "navFindMp" },
    ...(flags.consultations ? [{ href: "/consultations", key: "navConsult" } as NavItem] : []),
  ];
}

/** Pages that do not fit the bar: polls, help and about, terms. Shown under "More" on desktop and as a list on the home page. */
export function moreNav(flags: { commitments: boolean; priorities: boolean } = FLAGS): NavItem[] {
  return [
    { href: "/polls", key: "navPolls" },
    ...(flags.commitments ? [{ href: "/commitments", key: "navCommit" } as NavItem] : []),
    ...(flags.priorities ? [{ href: "/priorities", key: "navPriority" } as NavItem] : []),
    { href: "/help", key: "navHelp" },
    { href: "/about", key: "navAbout" },
    { href: "/terms", key: "navTerms" },
  ];
}

/** A person with a working role sees the pages of that job, not the citizen ones (no "report a problem", ideas or ask-your-MP). */
const OFFICE: NavItem[] = [{ href: "/office", key: "officeCta" }, { href: "/office/issues", key: "rnIssues" }, { href: "/office/questions", key: "rnQuestions" }, { href: "/office/ideas", key: "rnIdeas" }];
const ROLE_BAR: Record<Exclude<MenuRole, null>, NavItem[]> = {
  mp: OFFICE,
  office_manager: OFFICE,
  case_officer: [{ href: "/office/mine", key: "rnMine" }, { href: "/office/map", key: "rnMap" }],
  agency_liaison: [{ href: "/office/agency", key: "rnAgency" }],
  publisher: [{ href: "/publish", key: "rnPublish" }],
  moderator: [{ href: "/admin/moderation", key: "rnModeration" }],
  admin: [{ href: "/admin", key: "rnAdmin" }, { href: "/admin/users", key: "rnUsers" }, { href: "/admin/verification", key: "rnVerify" }, { href: "/admin/moderation", key: "rnModeration" }],
};
/** Public pages still useful to someone at work. */
const ROLE_MORE = ["/area", "/projects", "/help", "/about", "/terms"];

/** The few links the desktop bar shows by name, Home first; every other page is under "More". */
const BAR = ["/", "/area", "/notices", "/ideas", "/ask"];
export { BAR_AT_LG } from "./nav-bar";
export function barNav(role: MenuRole = null): NavItem[] {
  if (!role) return primaryNav().filter((i) => BAR.includes(i.href));
  return [{ href: "/", key: "navHome" }, ...ROLE_BAR[role], ...primaryNav().filter((i) => i.href === "/notices")];
}
/** What the header needs, worked out on the server so the menu lists (and this file) stay out of the browser's first load. */
export interface NavData { bar: NavItem[]; overflow: NavItem[] }
export function navFor(role: MenuRole = null): NavData { return { bar: barNav(role), overflow: overflowNav(role) }; }
export function overflowNav(role: MenuRole = null): NavItem[] {
  if (role) return [...primaryNav(), ...moreNav()].filter((i) => ROLE_MORE.includes(i.href));
  return [...primaryNav().filter((i) => !BAR.includes(i.href)), ...moreNav()];
}
