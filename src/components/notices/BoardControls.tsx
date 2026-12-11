import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { cx, focusRing } from "@/components/ui/cx";
import type { Dict, Lang } from "@/lib/i18n";
import { KIND_LABELS, NOTICE_KINDS } from "@/lib/notice-rules";
import type { District } from "@/lib/notices-public";
import { BOARD_TABS, boardHref, LISTING_KINDS, type BoardQuery, type BoardTab } from "@/lib/notices-board";

const LABEL: Record<BoardTab, "ntcTabAll" | "ntcTabMine" | "ntcTabNational" | "ntcTabListings" | "ntcTabArchive"> = {
  all: "ntcTabAll", mine: "ntcTabMine", national: "ntcTabNational", listings: "ntcTabListings", archive: "ntcTabArchive",
};

/** Tabs are plain links and the filters a plain GET form, so the board works with no JavaScript. */
export function BoardTabs({ q, t }: { q: BoardQuery; t: Dict }) {
  return (
    <nav aria-label={t.ntcTabsAria}>
      <ul className="flex flex-wrap gap-1 border-b border-line">
        {BOARD_TABS.map((tab) => (
          <li key={tab}>
            <Link href={boardHref(q, { tab, kind: undefined })} aria-current={q.tab === tab ? "page" : undefined}
              className={cx("inline-flex min-h-11 items-center border-b-[3px] px-3 font-medium", q.tab === tab ? "border-civic text-civic" : "border-transparent text-ink-2 hover:underline", focusRing)}>
              {t[LABEL[tab]]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const field = cx("min-h-11 w-full rounded-xl border border-line bg-white px-3", focusRing);

export function BoardFilters({ q, t, lang, districts = [] }: { q: BoardQuery; t: Dict; lang: Lang; districts?: District[] }) {
  const kinds = q.tab === "listings" ? LISTING_KINDS : NOTICE_KINDS;
  const active = !!(q.q || q.kind || q.open || q.body || q.district || q.sort);
  return (
    <form action="/notices" method="get" aria-label={t.ntcFiltersAria} className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end">
      {q.tab !== "all" && <input type="hidden" name="tab" value={q.tab} />}
      {q.body && <input type="hidden" name="body" value={q.body} />}
      <label className="block"><span className="mb-1 block text-sm font-medium">{t.ntcSearch}</span>
        <input type="search" name="q" defaultValue={q.q ?? ""} maxLength={80} className={field} />
      </label>
      <label className="block"><span className="mb-1 block text-sm font-medium">{t.ntcKindLabel}</span>
        <select name="kind" defaultValue={q.kind ?? ""} className={field}>
          <option value="">{t.ntcKindAll}</option>
          {kinds.map((k) => <option key={k} value={k}>{KIND_LABELS[k][lang]}</option>)}
        </select>
      </label>
      <button type="submit" className={buttonClass({ variant: "secondary" })}>{t.ntcApply}</button>
      {q.tab === "listings" && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:col-span-3 sm:grid-cols-2">
          <label className="block"><span className="mb-1 block text-sm font-medium">{t.ntcSort}</span>
            <select name="sort" defaultValue={q.sort ?? ""} className={field}>
              <option value="">{t.ntcSortNewest}</option>
              <option value="closing">{t.ntcSortClosing}</option>
            </select>
          </label>
          {districts.length > 0 && (
            <label className="block"><span className="mb-1 block text-sm font-medium">{t.ntcDistrict}</span>
              <select name="district" defaultValue={q.district ?? ""} aria-describedby="ntc-district-note" className={field}>
                <option value="">{t.ntcDistrictAll}</option>
                {districts.map((d) => <option key={d.code} value={d.code}>{lang === "en" ? d.name_en : d.name_bn}</option>)}
              </select>
              <span id="ntc-district-note" className="mt-1 block text-xs text-muted">{t.ntcDistrictNote}</span>
            </label>
          )}
        </div>
      )}
      {q.tab !== "archive" && (
        <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" name="open" value="1" defaultChecked={q.open} className="size-5" />{t.ntcOpenOnly}</label>
      )}
      {active && <p className="sm:col-span-3"><Link href={boardHref({ tab: q.tab, open: false })} className="inline-flex min-h-11 items-center text-civic underline">{t.ntcClear}</Link></p>}
    </form>
  );
}
