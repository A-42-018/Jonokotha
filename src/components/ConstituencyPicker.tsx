"use client";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { usePathname } from "next/navigation";
import { areaAsked, CHOOSE_AREA, markAreaAsked, type Area } from "@/lib/constituency";
import type { Lang } from "@/lib/i18n";
import type { Labels } from "./ConstituencyDialog";

type DialogProps = { selected: Area; lang: Lang; labels: Labels; openCount: number };

/** The seat button is in every page's header; the search dialog (map lookup, search, list) loads only when it is first opened,
 * with a plain `import()` so the first-load JavaScript stays within the budget (tests/e2e/perf.spec.ts). */
export default function ConstituencyPicker({ selected, signedIn, lang, labels }: { selected: Area; signedIn: boolean; lang: Lang; labels: Labels }) {
  const path = usePathname();
  const [Dialog, setDialog] = useState<ComponentType<DialogProps> | null>(null);
  const [openCount, setOpenCount] = useState(0);
  const autoOpened = useRef(false);
  const name = (c: { nameBn: string; nameEn: string }) => (lang === "bn" ? c.nameBn : c.nameEn);

  function open() {
    setOpenCount((n) => n + 1);
    if (!Dialog) void import("./ConstituencyDialog").then((m) => setDialog(() => m.default));
  }

  // Another part of the page (the report form) can ask for the picker.
  useEffect(() => {
    const ask = () => { setOpenCount((n) => n + 1); void import("./ConstituencyDialog").then((m) => setDialog(() => m.default)); };
    window.addEventListener(CHOOSE_AREA, ask);
    return () => window.removeEventListener(CHOOSE_AREA, ask);
  }, []);

  // First sign-in: ask once if nothing has been chosen yet. Not inside the office and admin workspaces: staff work there first, and the office tour
  // opens its own dialog on the same visit (two stacked modals hid the page behind them).
  const workspace = path === "/office" || path.startsWith("/office/") || path === "/admin" || path.startsWith("/admin/") || path === "/publish" || path.startsWith("/publish/");
  useEffect(() => {
    if (signedIn && selected.sample && !workspace && !autoOpened.current && !areaAsked()) {
      autoOpened.current = true;
      markAreaAsked();   // ask once per browser, not after every reload; the button in the header opens it again any time
      setOpenCount((n) => n + 1);
      void import("./ConstituencyDialog").then((m) => setDialog(() => m.default));
    }
  }, [signedIn, selected, workspace]);

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        // WCAG 2.5.3: the visible words (the area name, then the sample badge, with a space between them) are all inside the name.
        aria-label={`${labels.open}: ${name(selected)}${selected.sample ? ` ${labels.sample}` : ""}`}
        className="inline-flex min-h-11 min-w-0 max-w-full items-center gap-1.5 rounded-lg px-1 sm:px-3 text-[0.9375rem] font-medium text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:max-w-72"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-[1.125rem] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>
        {/* Phones have no room for one line: two small lines show the whole name instead of cutting it after a few letters. */}
        <span className="min-w-0 text-start max-sm:line-clamp-2 max-sm:text-[0.8125rem] max-sm:leading-tight sm:truncate">{name(selected)}</span>
        {selected.sample && <>{" "}<span className="shrink-0 rounded-full max-sm:hidden bg-amber px-2 text-[0.8125rem] font-semibold text-ink">{labels.sample}</span></>}
      </button>
      {Dialog && <Dialog selected={selected} lang={lang} labels={labels} openCount={openCount} />}
    </>
  );
}
