import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/AccountMenu";
import { cx, focusRing } from "@/components/ui/cx";
import SignOutButton from "./SignOutButton";

export type ProfileMenuItem = { href: string; label: string; active?: boolean };

/**
 * The side card of the profile page: photo, name, email, role and area chips, optional numbers and action, then a short menu.
 * The same card serves citizens and office staff; the page decides what goes in it.
 */
export default function ProfileCard({ name, email, avatar, chips, stats, statsLabel, action, menu, menuLabel, signOut }: {
  name: string;
  email: string | null;
  avatar: string | null;
  chips: ReactNode;
  stats?: { label: string; value: string; hint?: string }[];
  statsLabel?: string;
  action?: ReactNode;
  menu: ProfileMenuItem[];
  menuLabel: string;
  signOut: { label: string; busy: string };
}) {
  return (
    <aside className="jk-card jk-pf-card overflow-hidden">
      <div className="flex flex-col items-center gap-2 px-5 pb-5 pt-6 text-center">
        <span className="jk-pf-photo rounded-full bg-[#f3eedf] p-1.5">
          <Avatar src={avatar} letter={name[0] ?? "?"} size="size-24 text-4xl" />
        </span>
        <h2 className="mt-1 break-words font-heading text-2xl font-bold text-brand-deep">{name}</h2>
        {email && email !== name && <p className="max-w-full break-all text-sm text-ink-2">{email}</p>}
        <div className="mt-1 flex flex-wrap justify-center gap-2">{chips}</div>
        {action && <div className="mt-2 w-full">{action}</div>}
      </div>
      {stats && (
        <dl aria-label={statsLabel} className="jk-pf-stats grid grid-cols-3 divide-x divide-line/25 border-y border-line/20 bg-[#f4f2ea] py-3 rtl:divide-x-reverse">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse items-center text-center" title={s.hint}>
              <dt className="text-sm text-ink-2">{s.label}{s.hint && <span className="sr-only"> ({s.hint})</span>}</dt>
              <dd className="font-heading text-xl font-bold">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <nav aria-label={menuLabel} className={cx("space-y-1 p-3", !stats && "border-t border-line/20")}>
        {menu.map((m) => (
          <Link
            key={m.href + m.label}
            href={m.href}
            aria-current={m.active ? "page" : undefined}
            className={cx(
              "flex min-h-11 items-center gap-2 rounded-xl px-4 font-medium",
              m.active ? "jk-pf-active bg-[#d7efe2] text-brand-deep" : "text-ink-2 hover:bg-slate-50",
              focusRing,
            )}
          >
            {m.active && <span aria-hidden className="size-2 rounded-full bg-civic" />}
            {m.label}
          </Link>
        ))}
        <div className="mt-1 border-t border-line/20 pt-1">
          <SignOutButton label={signOut.label} busyLabel={signOut.busy} className={cx("flex min-h-11 w-full items-center rounded-xl px-4 text-start font-medium text-danger hover:bg-danger/5 disabled:opacity-60", focusRing)} />
        </div>
      </nav>
    </aside>
  );
}
