import type { ReactNode } from "react";

// 2px line icons for the help, sign-in, settings and reading pages. Decoration only: the words beside them carry the meaning.
const PATH = {
  question: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.6 9.4a2.5 2.5 0 114 2c-1 .7-1.6 1.1-1.6 2.2M12 16.8v.1",
  shield: "M12 3l7 3v5.5c0 4.4-2.9 7.9-7 9.5-4.1-1.6-7-5.1-7-9.5V6zM9 12l2 2 4-4.5",
  globe: "M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z",
  video: "M12 21a9 9 0 100-18 9 9 0 000 18zM10 8.5v7l5.5-3.5z",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  mail: "M3.5 6h17v12h-17zM4 7l8 6 8-6",
  alert: "M12 4l9 16H3zM12 10v4.5M12 17.4v.1",
  phone: "M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 17.5h2",
  chat: "M12 4c-5 0-8.5 3.2-8.5 7.2 0 2 .9 3.8 2.4 5.1L5 20.5l4.4-2c.8.2 1.7.3 2.6.3 5 0 8.5-3.3 8.5-7.6S17 4 12 4z",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3",
  plus: "M12 5v14M5 12h14",
  arrow: "M5 12h14M13 6l6 6-6 6",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5z",
  key: "M8 16a4 4 0 100-8 4 4 0 000 8zM12 12h9M18 12v3.5M21 12v2.5",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM5 20c1-3.5 3.8-5 7-5s6 1.5 7 5",
  check: "M12 21a9 9 0 100-18 9 9 0 000 18zM8.5 12.5l2.5 2.5 4.5-5",
  circle: "M12 21a9 9 0 100-18 9 9 0 000 18z",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7.5V12l3 2",
  cross: "M12 21a9 9 0 100-18 9 9 0 000 18zM9 9l6 6M15 9l-6 6",
  sun: "M12 16a4 4 0 100-8 4 4 0 000 8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4",
  moon: "M20 14.5A8.5 8.5 0 019.5 4 8.5 8.5 0 1020 14.5z",
  bell: "M6 16v-5a6 6 0 1112 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 004 0",
  download: "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14",
  trash: "M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13",
  reset: "M5 12a7 7 0 107-7H7M9.5 2.5L7 5l2.5 2.5",
  spark: "M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z",
} as const;

export type HelpIconName = keyof typeof PATH;

export function HelpIcon({ name, className = "size-5" }: { name: HelpIconName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATH[name]} />
    </svg>
  );
}

/** The "call 999" line: red tint, a warning sign and words. */
export function AlertStrip({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3">
      <HelpIcon name="alert" className="mt-0.5 size-5 text-danger" />
      <p className="font-medium">{children}</p>
    </div>
  );
}
