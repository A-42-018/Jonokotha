import type { ReactNode } from "react";

// 2px line icons for the help pages. Decoration only: the words beside them carry the meaning.
const PATH = {
  question: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.6 9.4a2.5 2.5 0 114 2c-1 .7-1.6 1.1-1.6 2.2M12 16.8v.1",
  shield: "M12 3l7 3v5.5c0 4.4-2.9 7.9-7 9.5-4.1-1.6-7-5.1-7-9.5V6zM9 12l2 2 4-4.5",
  globe: "M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  mail: "M3.5 6h17v12h-17zM4 7l8 6 8-6",
  alert: "M12 4l9 16H3zM12 10v4.5M12 17.4v.1",
  phone: "M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 17.5h2",
  chat: "M12 4c-5 0-8.5 3.2-8.5 7.2 0 2 .9 3.8 2.4 5.1L5 20.5l4.4-2c.8.2 1.7.3 2.6.3 5 0 8.5-3.3 8.5-7.6S17 4 12 4z",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3",
  plus: "M12 5v14M5 12h14",
  arrow: "M5 12h14M13 6l6 6-6 6",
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
