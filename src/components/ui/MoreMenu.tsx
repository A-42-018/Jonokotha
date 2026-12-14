"use client";
import { useEffect, useId, useRef, useState, type ComponentType } from "react";
import { cx, ringOnDark } from "./cx";
import { isActivePath } from "./nav";
import { useT } from "./useT";
import { BAR_AT_LG } from "@/lib/nav-bar";
import type { NavData } from "@/lib/nav-items";
import type { MoreMenuListProps } from "./MoreMenuList";

/**
 * The header's page list. On desktop it is "More": the pages that do not fit the bar. With `all` it is the menu button for phones and tablets: every page,
 * the office link for staff, and (on phones, where the header has no room for it) the language switch. Closes on Escape and outside click.
 */
export default function MoreMenu({ path, nav, all = false, isStaff = false, hasRole = false }: { path: string; nav: NavData; all?: boolean; isStaff?: boolean; hasRole?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const [List, setList] = useState<ComponentType<MoreMenuListProps> | null>(null);
  // A plain `import()` (as in AccountMenu): the list's code is fetched the first time the button is touched, focused or pressed.
  const load = () => { if (!List) void import("./MoreMenuList").then((m) => setList(() => m.default), () => setOpen(false)); };
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const items = [
    ...(all ? nav.bar : []),
    ...nav.overflow,
  ].map((i) => ({ href: i.href, label: t[i.key] })).concat(all && isStaff && !hasRole ? [{ href: "/office", label: t.officeCta }] : []);
  const active = !all && items.some((i) => isActivePath(path, i.href));
  // Between lg and xl the bar has no room for its last links, so "More" lists them too.
  const squeezed = all ? [] : nav.bar.slice(BAR_AT_LG).map((i) => ({ href: i.href, label: t[i.key] }));
  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} aria-controls={id} aria-label={all ? t.navMenu : undefined} onPointerEnter={load} onFocus={load} onClick={() => { load(); setOpen((o) => !o); }}
        className={cx("inline-flex min-h-11 items-center gap-1 rounded-lg text-[0.9375rem] font-medium hover:bg-white/10", all ? "min-w-11 justify-center text-xl text-white" : "whitespace-nowrap px-2.5", active ? "font-semibold text-white" : "text-white/90", ringOnDark)}>
        {all ? <span aria-hidden>☰</span> : <>{t.navMore} <span aria-hidden>▾</span></>}
      </button>
      {open && List && <List id={id} path={path} all={all} items={items} squeezed={squeezed} close={() => setOpen(false)} />}
    </div>
  );
}
