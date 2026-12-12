import Link from "next/link";
import { cx } from "@/components/ui/cx";
import type { Dict } from "@/lib/i18n";
import type { Door } from "@/lib/landing";

const DOORS: { door: Door; title: "rlDoorCitizen" | "rlDoorOffice" | "rlDoorPlatform"; body: "rlDoorCitizenBody" | "rlDoorOfficeBody" | "rlDoorPlatformBody" }[] = [
  { door: "citizen", title: "rlDoorCitizen", body: "rlDoorCitizenBody" },
  { door: "office", title: "rlDoorOffice", body: "rlDoorOfficeBody" },
  { door: "platform", title: "rlDoorPlatform", body: "rlDoorPlatformBody" },
];

/**
 * The three doors of the sign-in page. Plain links (the page is rendered on the server for the chosen door), so they work without script.
 * Choosing a door only changes which form is shown: the role itself always comes from the account's records after sign-in.
 */
export default function RoleDoors({ t, current, next, compact = false }: { t: Dict; current: Door; next: string; compact?: boolean }) {
  const href = (door: Door) => `/login?door=${door}${next ? `&next=${encodeURIComponent(next)}` : ""}`;
  return (
    <nav aria-label={t.rlDoorsLabel} className="mb-4">
      <ul className={cx("grid gap-2", "grid-cols-3")}>
        {DOORS.map(({ door, title, body }) => {
          const on = door === current;
          return (
            <li key={door}>
              <Link
                href={href(door)}
                aria-current={on ? "page" : undefined}
                className={cx("flex h-full min-h-11 flex-col gap-0.5 rounded-2xl border-2 px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic",
                  on ? "border-brand-deep bg-brand-deep text-white" : "jk-lg-alt border-line/60 bg-[#f7f1e3] text-foreground hover:bg-[#efe6d0]")}
              >
                <span className={cx("font-semibold max-sm:text-center", compact && "text-center")}>{t[title]}</span>
                <span className={cx("text-sm", on ? "text-white/90" : "text-muted", compact ? "sr-only" : "max-sm:sr-only")}>{t[body]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
