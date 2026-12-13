"use client";
import Link from "next/link";
import { Avatar, type AccountPanelProps } from "./AccountMenu";

const ICON = "size-5 shrink-0 text-civic";
const item = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-start font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-civic";

/** The drop-down under the account button. Loaded when the button is first used, so no page pays for it up front (tests/e2e/perf.spec.ts). */
export default function AccountMenuPanel({ email, avatar, role, labels, roleText, work, busy, onClose, onSignOut }: AccountPanelProps) {
  return (
    <div role="menu" aria-label={labels.menu} className="absolute end-0 z-20 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 text-foreground shadow-lg">
      <div className="flex items-center gap-3">
        <Avatar src={avatar} letter={email[0]} size="size-10 text-lg" />
        <p className="min-w-0 truncate text-sm text-slate-600">{email}</p>
      </div>
      <p className="mt-2 inline-block rounded-full bg-teal/15 px-2 py-0.5 text-xs text-teal-strong">{roleText ?? (role === "admin" ? labels.admin : role === "staff" ? labels.staff : labels.citizen)}</p>
      <div className="mt-3 space-y-0.5 border-t border-slate-200 pt-2">
        <Link href="/me" role="menuitem" onClick={onClose} className={item}>
          <svg aria-hidden viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
          {labels.profile}
        </Link>
        {(role === "staff" || role === "admin") && (
          <Link href={work?.href ?? "/office"} role="menuitem" onClick={onClose} className={item}>
            <svg aria-hidden viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg>
            {work?.label ?? labels.office}
          </Link>
        )}
        <Link href="/settings" role="menuitem" onClick={onClose} className={item}>
          <svg aria-hidden viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>
          {labels.settings}
        </Link>
      </div>
      <button
        type="button"
        role="menuitem"
        disabled={busy}
        onClick={onSignOut}
        className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-lg border border-slate-300 px-3 text-start font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-civic"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0 text-danger" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
        {busy ? labels.signingOut : labels.signOut}
      </button>
    </div>
  );
}
