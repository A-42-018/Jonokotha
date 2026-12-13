"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cx } from "./cx";
import { isActivePath } from "./nav";
import { useT } from "./useT";

export interface PanelLink { href: string; label: string; exact?: boolean }

/** Deep-green side menu for the office and admin workspaces (lg and up), one "Menu" button that opens the list on phones and tablets. */
export default function PanelSidebar({ links, aria, title }: { links: PanelLink[]; aria: string; title: string }) {
  const path = usePathname();
  const t = useT();
  const [openOn, setOpenOn] = useState<string | null>(null);   // the page the list was opened on: moving to another page closes it
  const open = openOn === path;
  const here = links.find((l) => (l.exact ? path === l.href : isActivePath(path, l.href)));
  return (
    <nav aria-label={aria} className="rounded-2xl bg-brand-deep p-2 text-white jk-lift lg:sticky lg:top-4 lg:self-start lg:p-3">
      <p className="hidden px-3 pb-2 pt-1 font-heading text-lg lg:block">{title}</p>
      <button type="button" aria-expanded={open} onClick={() => setOpenOn(open ? null : path)} className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:hidden">
        <span aria-hidden>☰</span>{t.navMenu}{here && <span className="min-w-0 truncate text-white/80">· {here.label}</span>}<span aria-hidden className="ms-auto">{open ? "▴" : "▾"}</span>
      </button>
      <ul className={cx("flex-col gap-1 lg:flex", open ? "mt-1 flex" : "hidden")}>
        {links.map((l) => {
          const active = l.exact ? path === l.href : isActivePath(path, l.href);
          return (
            <li key={l.href} className="shrink-0">
              <Link href={l.href} onClick={() => setOpenOn(null)} aria-current={active ? "page" : undefined}
                className={cx("flex min-h-11 items-center rounded-xl px-3 text-sm font-medium", active ? "bg-white text-brand-deep" : "text-white hover:bg-white/10", "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white")}>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
