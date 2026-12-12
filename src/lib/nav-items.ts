import { FLAGS } from "./flags";

/** One place for citizen navigation (masterplan 6.1 and 6.2), used by the desktop top bar and the "more" lists. */
export interface NavItem { href: string; key: "navHome" | "navArea" | "navProjects" | "navIdeas" | "navAskMp" | "navFindMp" | "navPolls" | "navHelp" | "navConsult" | "navTerms" | "navAbout" | "navCommit" | "navPriority" | "navNotices" }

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

/** The few links the desktop bar shows by name. The logo already leads home; every other page is under "More". */
const BAR = ["/area", "/notices", "/ideas", "/ask"];
export function barNav(): NavItem[] {
  return primaryNav().filter((i) => BAR.includes(i.href));
}
export function overflowNav(): NavItem[] {
  return [...primaryNav().filter((i) => i.href !== "/" && !BAR.includes(i.href)), ...moreNav()];
}
