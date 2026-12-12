/** Shared navigation rules for TopNav, BottomTabBar and MainShell. */

/** Routes where the phone tab bar is hidden: typing flows, where it would ride up over the keyboard. */
const TAB_BAR_HIDDEN = ["/report", "/login", "/dev/screens/report"]; // last one: audit-only demo of the wizard

export function isActivePath(path: string, href: string): boolean {
  return href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
}

/** For a menu link: the two dashboard roots are current only on themselves, or they would light up together with their own sub-pages. */
export function isCurrentLink(path: string, href: string): boolean {
  return href === "/office" || href === "/admin" ? path === href : isActivePath(path, href);
}

export function tabBarHidden(path: string): boolean {
  return TAB_BAR_HIDDEN.some((p) => isActivePath(path, p));
}
