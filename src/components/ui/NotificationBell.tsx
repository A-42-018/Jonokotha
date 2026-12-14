"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cx, ringOnDark } from "./cx";
import { BellIcon } from "./NavIcons";
import { useLang } from "./useLang";
import { useT } from "./useT";

/**
 * Bell: a link to the notification centre with the person's own unread count when signed in (see bellCount.ts for how the count is kept; it loads after the page).
 * Plain fetch and state (no query client) keep the first-load JavaScript small.
 */
export default function NotificationBell({ userId = null }: { userId?: string | null }) {
  const t = useT();
  const lang = useLang();
  const [count, setCount] = useState<number | null>(null);
  // The number formatting (and with it the country settings) loads with the counting code: there is nothing to format until a count has arrived.
  const [fmt, setFmt] = useState<typeof import("./bellCount") | null>(null);
  useEffect(() => {
    if (!userId) return;
    let stop: (() => void) | undefined;
    let gone = false;
    // The counting code (Realtime or a poll every minute) is fetched only for a signed-in person, after the page is up.
    void import("./bellCount").then((m) => { if (gone) return; setFmt(m); stop = m.watchUnread(userId, setCount); }, () => { /* offline: no count until the next page */ });
    return () => { gone = true; stop?.(); };
  }, [userId]);

  const unread = count ?? 0;
  const label = unread > 0 && fmt ? `${t.navBell}, ${fmt.unreadText(t.lvUnread, unread, lang)}` : t.navBell;
  return (
    <Link href="/notifications" aria-label={label} className={cx("relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-white hover:bg-white/10", ringOnDark)}>
      <BellIcon />
      {unread > 0 && fmt && <span aria-hidden data-unread className="absolute end-0.5 top-0.5 min-w-5 rounded-full bg-danger px-1 text-center text-xs font-semibold leading-5 text-white">{fmt.badgeText(unread, lang)}</span>}
    </Link>
  );
}
