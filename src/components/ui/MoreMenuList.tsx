"use client";
import Link from "next/link";
import { cx, focusRing } from "./cx";
import { isActivePath } from "./nav";
import { useT } from "./useT";

export type MoreMenuListProps = { id: string; path: string; all: boolean; items: { href: string; label: string }[]; squeezed: { href: string; label: string }[]; close: () => void };

/** The drop-down of MoreMenu. A file of its own: it loads when the button is first touched, focused or pressed, not with the header. */
export default function MoreMenuList({ id, path, all, items, squeezed, close }: MoreMenuListProps) {
  const t = useT();
  const row = cx("flex min-h-11 items-center rounded-lg px-3 hover:bg-slate-100", focusRing);
  return (
    <ul id={id} aria-label={t.navMoreAria} className="absolute end-0 z-40 mt-1 max-h-[65vh] w-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-base text-foreground shadow-lg">
      {/* First, so a person who cannot read this language finds it without scrolling. Route handler (sets the cookie, redirects back), so a plain anchor is intended. */}
      {all && <li className="border-b border-slate-200 sm:hidden"><a href="/lang" aria-label={t.navLangSwitch} className={cx(row, "font-semibold")}>{t.switchLang}</a></li>}
      {squeezed.map((i) => (
        <li key={i.href} className="xl:hidden"><Link href={i.href} aria-current={isActivePath(path, i.href) ? "page" : undefined} onClick={close} className={row}>{i.label}</Link></li>
      ))}
      {items.map((i) => (
        <li key={i.href}><Link href={i.href} aria-current={isActivePath(path, i.href) ? "page" : undefined} onClick={close} className={row}>{i.label}</Link></li>
      ))}
    </ul>
  );
}
