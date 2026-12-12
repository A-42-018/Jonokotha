"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Badge from "./Badge";
import { cx, ringOnDark } from "./cx";
import { isCurrentLink } from "./nav";
import MoreMenu from "./MoreMenu";
import NotificationBell from "./NotificationBell";
import SignedAsStrip from "./SignedAsStrip";
import { useLang } from "./useLang";
import { useT } from "./useT";
import { barNav, type MenuRole } from "@/lib/nav-items";

/**
 * The one header, a deep green band (redesign §2b) with a marigold wordmark and report button. Always ONE row. Phones and tablets (under 1024px):
 * logo, area picker (shrinks and truncates), bell, menu button, account, and the language switch from 640px (the bottom tab bar holds the main pages).
 * lg and up: logo, five links and "More", picker, bell, report CTA, language, account. Keep the named links few, or the row stops fitting at 1024px.
 */
export default function TopNav({ isStaff, userId = null, picker, account, signedAs = null, workRole = null }: { workRole?: MenuRole; isStaff: boolean; userId?: string | null; picker: ReactNode; account: ReactNode; signedAs?: string | null }) {
  const t = useT();
  const short = useLang() === "bn" ? "EN" : "বাং";
  const path = usePathname();
  const items = [
    ...barNav(workRole).map((i) => ({ href: i.href, label: t[i.key] })),
    ...(isStaff && !workRole ? [{ href: "/office", label: t.officeCta }] : []),
  ];
  return (
    <header className="bg-brand-deep text-white shadow-[0_4px_14px_rgb(11_61_46/0.22)] lg:sticky lg:top-0 lg:z-40">
      <div className="mx-auto flex w-full max-w-[90rem] 2xl:max-w-[120rem] flex-nowrap lg:flex-wrap items-center gap-x-1 px-3 py-2 min-[360px]:gap-x-2 min-[360px]:px-4 sm:px-6 lg:px-8 2xl:gap-x-3">
        <Link href="/" className={cx("-ms-1 flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-0.5 font-heading font-bold text-amber sm:gap-2.5 sm:px-1", ringOnDark)}>
          {/* Logo lockup: street scene art (drawn for the deep green band, no plate) and the Bangla wordmark in every language. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/jonokotha-scene.svg" alt="" width={980} height={430} loading="lazy" decoding="async" fetchPriority="low" className="hidden h-7 w-auto sm:block sm:h-11 lg:hidden xl:block xl:h-7 2xl:h-11" />
          <span aria-hidden="true" lang="bn" className="text-xl leading-none sm:text-3xl lg:text-xl 2xl:text-3xl">জনকথা</span>
          <span className="sr-only">{t.appName}</span>
        </Link>
        <nav aria-label={t.navAria} className="hidden lg:block">
          <ul className="flex items-center gap-0.5">
            {items.map((i) => {
              const active = isCurrentLink(path, i.href);
              return (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={active ? "page" : undefined}
                    className={cx("inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-[3px] px-1.5 2xl:px-2.5 text-[0.9375rem] font-medium", active ? "border-amber font-semibold text-white" : "border-transparent text-white/90 hover:bg-white/10 hover:text-white", ringOnDark)}
                  >
                    {i.label}
                  </Link>
                </li>
              );
            })}
            <li><MoreMenu path={path} workRole={workRole} /></li>
          </ul>
        </nav>
        <div className="ms-auto flex min-w-11 shrink">{picker}</div>
        <div className="flex shrink-0 items-center gap-1 text-sm xl:gap-2">
          {/* Wrappers hide: `hidden` loses to the inline-flex inside Badge and buttonClass. */}
          <div className="hidden 2xl:block"><Badge tone="warningOnDark">{t.demoBadge}</Badge></div>
          <NotificationBell userId={userId} />
          {/* White, not a second warm colour: the one filled red button on a page stays the main report action (hero, bottom tab bar). */}
          {!workRole && <div className="hidden shrink-0 lg:block"><Link href="/report" className={cx("inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-white px-3.5 font-semibold 2xl:px-5 text-civic hover:bg-white/90", ringOnDark)}>{t.reportCta}</Link></div>}
          {/* Route handler (sets the cookie, redirects back), so a plain anchor is intended. */}
          <a href="/lang" aria-label={t.navLangSwitch} className={cx("hidden sm:inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-white/30 px-2.5 text-sm font-medium text-white 2xl:px-3 hover:bg-white/10", ringOnDark)}>
            {/* At a larger text size on a narrow screen there is no room for the full name: a short code (the accessible name already carries the full language). */}
            <span className="jk-lang-short hidden" aria-hidden="true">{short}</span>
            <span className="jk-lang-full">{t.switchLang}</span>
          </a>
          <div className="lg:hidden"><MoreMenu path={path} all isStaff={isStaff} workRole={workRole} /></div>
          {account}
        </div>
      </div>
      <SignedAsStrip signedAs={signedAs} />
    </header>
  );
}
