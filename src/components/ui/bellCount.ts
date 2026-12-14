import { fillNum, fmtNum } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { fetchUnreadCount, listenOwnNotices, POLL_MS, realtimeOn } from "@/lib/live";

/** The number in the red badge ("99+" past ninety-nine), in the page language's digits. */
export function badgeText(n: number, lang: Lang): string { return n > 99 ? `${fmtNum(99, lang)}+` : fmtNum(n, lang); }
/** The "N unread" part of the bell's accessible name. */
export function unreadText(template: string, n: number, lang: Lang): string { return fillNum(template, { n }, lang); }

/**
 * Keeps `onCount` up to date with the person's own unread count: Realtime on their own rows once the server has it on (B5.8), otherwise a read every
 * minute while the tab is visible. Returns the function that stops it. Loaded by NotificationBell only for a signed-in person, after the page is up.
 */
export function watchUnread(userId: string, onCount: (n: number) => void): () => void {
  const read = () => { void fetchUnreadCount().then((n) => { if (n !== null) onCount(n); }); };
  read();
  let timer: ReturnType<typeof setInterval> | undefined;
  const startPolling = () => { if (!timer) timer = setInterval(() => { if (document.visibilityState === "visible") read(); }, POLL_MS); };
  const stopPolling = () => { if (timer) { clearInterval(timer); timer = undefined; } };
  const onShow = () => { if (document.visibilityState === "visible") read(); };
  document.addEventListener("visibilitychange", onShow);
  let off: (() => void) | undefined;
  let gone = false;
  if (realtimeOn()) {
    void import("@/lib/supabase/client").then(({ supabaseBrowser }) => {
      if (gone) return;
      off = listenOwnNotices(supabaseBrowser() as never, userId, read, (live) => { if (live) stopPolling(); else startPolling(); });
    }).catch(startPolling);
  } else startPolling();
  return () => { gone = true; stopPolling(); off?.(); document.removeEventListener("visibilitychange", onShow); };
}
