"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { cx, focusRing, ringOnDark } from "./cx";
import { isActivePath } from "./nav";
import { useT } from "./useT";
import { BAR_AT_LG, barNav, overflowNav, type MenuRole } from "@/lib/nav-items";

/**
 * The header's page list. On desktop it is "More": the pages that do not fit the bar. With `all` it is the menu button for phones and tablets: every page,
 * the office link for staff, and (on phones, where the header has no room for it) the language switch. Closes on Escape and outside click.
 */
export default function MoreMenu({ path, all = false, isStaff = false, workRole = null }: { path: string; all?: boolean; isStaff?: boolean; workRole?: MenuRole }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const items = [
    ...(all ? barNav(workRole) : []),
    ...overflowNav(workRole),
  ].map((i) => ({ href: i.href, label: t[i.key] })).concat(all && isStaff && !workRole ? [{ href: "/office", label: t.officeCta }] : []);
  const active = !all && items.some((i) => isActivePath(path, i.href));
  // Between lg and xl the bar has no room for its last links, so "More" lists them too.
  const squeezed = all ? [] : barNav(workRole).slice(BAR_AT_LG).map((i) => ({ href: i.href, label: t[i.key] }));
  const row = cx("flex min-h-11 items-center rounded-lg px-3 hover:bg-slate-100", focusRing);
  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} aria-controls={id} aria-label={all ? t.navMenu : undefined} onClick={() => setOpen((o) => !o)}
        className={cx("inline-flex min-h-11 items-center gap-1 rounded-lg text-[0.9375rem] font-medium hover:bg-white/10", all ? "min-w-11 justify-center text-xl text-white" : "whitespace-nowrap px-2.5", active ? "font-semibold text-white" : "text-white/90", ringOnDark)}>
        {all ? <span aria-hidden>☰</span> : <>{t.navMore} <span aria-hidden>▾</span></>}
      </button>
      {open && (
        <ul id={id} aria-label={t.navMoreAria} className="absolute end-0 z-40 mt-1 max-h-[65vh] w-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-base text-foreground shadow-lg">
          {/* First, so a person who cannot read this language finds it without scrolling. Route handler (sets the cookie, redirects back), so a plain anchor is intended. */}
          {all && <li className="border-b border-slate-200 sm:hidden"><a href="/lang" aria-label={t.navLangSwitch} className={cx(row, "font-semibold")}>{t.switchLang}</a></li>}
          {squeezed.map((i) => (
            <li key={i.href} className="xl:hidden"><Link href={i.href} aria-current={isActivePath(path, i.href) ? "page" : undefined} onClick={() => setOpen(false)} className={row}>{i.label}</Link></li>
          ))}
          {items.map((i) => (
            <li key={i.href}><Link href={i.href} aria-current={isActivePath(path, i.href) ? "page" : undefined} onClick={() => setOpen(false)} className={row}>{i.label}</Link></li>
          ))}
        </ul>
      )}
    </div>
  );
}
