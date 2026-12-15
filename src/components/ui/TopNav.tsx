"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx, ringOnDark } from "./cx";
import { isCurrentLink } from "./nav";
import HeaderTools from "./HeaderTools";
import MoreMenu from "./MoreMenu";
import NavDemoSwitch from "./NavDemoSwitch";
import NotificationBell from "./NotificationBell";
import { useLang } from "./useLang";
import { useT } from "./useT";
import { BAR_AT_LG } from "@/lib/nav-bar";
import type { MenuRole, NavData } from "@/lib/nav-items";

/**
 * The one header, a deep green band (redesign §2b) with a marigold wordmark and report button. Always ONE row. Phones and tablets (under 1024px):
 * logo, area picker (shrinks and truncates), tools button (HeaderTools), bell, menu button, account, and the language switch from 640px (the bottom tab bar holds the main pages).
 * lg and up: logo, links and "More", picker, bell, report CTA, language, account. Only BAR_AT_LG links are named until xl (the rest move into
 * "More"), or the row stops fitting at 1024px. The header stays at the top of the screen at every width.
 */
export default function TopNav({ isStaff, userId = null, picker, account, nav, workRole = null, voice = false }: { nav: NavData; voice?: boolean; workRole?: MenuRole; isStaff: boolean; userId?: string | null; picker: ReactNode; account: ReactNode; }) {
  const t = useT();
  const lang = useLang();
  const path = usePathname();
  const items = [
    ...nav.bar.map((i) => ({ href: i.href, label: t[i.key] })),
    ...(isStaff && !workRole ? [{ href: "/office", label: t.officeCta }] : []),
  ];
  return (
    <header className="sticky top-0 z-40 bg-brand-deep text-white shadow-[0_4px_14px_rgb(11_61_46/0.22)]">
      <div className="mx-auto flex w-full max-w-[90rem] 2xl:max-w-[120rem] flex-nowrap items-center gap-x-1 px-3 py-2 min-[360px]:gap-x-2 min-[360px]:px-4 sm:px-6 lg:px-8 2xl:gap-x-3">
        <Link href="/" className={cx("-ms-1 flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-0.5 font-heading font-bold text-amber sm:gap-2.5 sm:px-1", ringOnDark)}>
          {/* Logo lockup: street scene art (drawn for the deep green band, no plate) and the Bangla wordmark in every language. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/jonokotha-scene.svg" alt="" width={980} height={430} loading="lazy" decoding="async" fetchPriority="low" className="hidden h-7 w-auto sm:block sm:h-11 lg:hidden xl:block xl:h-7 2xl:h-11" />
          <span aria-hidden="true" lang="bn" className="text-xl leading-none sm:text-3xl lg:text-xl 2xl:text-3xl">জনকথা</span>
          <span className="sr-only">{t.appName}</span>
        </Link>
        <nav aria-label={t.navAria} className="hidden lg:block">
          <ul className="flex items-center gap-0.5">
            {items.map((i, n) => {
              const active = isCurrentLink(path, i.href);
              return (
                <li key={i.href} className={n >= BAR_AT_LG ? "hidden xl:block" : undefined}>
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
            <li><MoreMenu path={path} nav={nav} hasRole={!!workRole} /></li>
          </ul>
        </nav>
        <div className="ms-auto flex min-w-11 shrink">{picker}</div>
        <div className="flex shrink-0 items-center text-sm sm:gap-1 xl:gap-2">
          {/* Wrappers hide: `hidden` loses to the inline-flex inside Badge and buttonClass. */}
          <HeaderTools voice={voice} />
          {/* Signed out on a phone the bell would only lead to sign-in: it makes room for the area name. */}
          <div className={userId ? undefined : "max-sm:hidden"}><NotificationBell userId={userId} /></div>
          {/* White, not a second warm colour: the one filled red button on a page stays the main report action (hero, bottom tab bar). */}
          {!workRole && <div className="hidden shrink-0 lg:block"><Link href="/report" className={cx("inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-white px-3.5 font-semibold 2xl:px-5 text-civic hover:bg-white/90", ringOnDark)}>{t.reportCta}</Link></div>}
          {/* Demo on/off: small, beside the language switch, from 640px. Phones get it beside the date in the home hero instead. */}
          <div className="hidden sm:block"><NavDemoSwitch /></div>
          {/* A sliding switch between the two languages: the knob sits under the one in use. A route handler sets the cookie and redirects back, so a plain anchor is intended. */}
          <a href="/lang" className={cx("group hidden sm:inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1.5 text-sm", ringOnDark)}>
            {/* The name is real text, not aria-label: the visible "বাং EN" is not part of the label, which breaks the rule that the name contains what is shown (WCAG 2.5.3). */}
            <span className="sr-only">{t.navLangSwitch}</span>
            <span aria-hidden="true" lang="bn" className={lang === "bn" ? "font-semibold text-white" : "text-white/65 group-hover:text-white"}>বাং</span>
            <span aria-hidden="true" className="relative h-5 w-9 shrink-0 rounded-full bg-white/25 group-hover:bg-white/35">
              <span className={cx("absolute top-0.5 size-4 rounded-full bg-amber", lang === "bn" ? "start-0.5" : "start-[1.125rem]")} />
            </span>
            <span aria-hidden="true" lang="en" className={lang === "en" ? "font-semibold text-white" : "text-white/65 group-hover:text-white"}>EN</span>
          </a>
          <div className="lg:hidden"><MoreMenu path={path} nav={nav} all isStaff={isStaff} hasRole={!!workRole} /></div>
          {account}
        </div>
      </div>
    </header>
  );
}
