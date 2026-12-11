/** The shapes and plain rules of the area notice board (NT-P2). No server code, so components and tests can use it. */
export interface BoardItem {
  item_type: "notice" | "announcement" | "alert" | "event"; ref: string; kind: string; title_bn: string | null; title_en: string | null; summary_bn: string | null; summary_en: string | null;
  issuer_type: "gov_body" | "mp_office"; issuer_ref: string; issuer_name_bn: string; issuer_name_en: string; scope_level: string; published_at: string; closes_at: string | null;
  starts_at: string | null; source_url: string | null; state_label: "active" | "closed" | "corrected" | "withdrawn"; is_demo: boolean;
}
export interface AreaBoardData { name_bn: string; name_en: string; unitsLoaded: boolean | null; items: BoardItem[] }

export const ALERT_DAYS = 3;
export const PRINT_ITEMS = 8;
const LOCAL_LEVELS = new Set(["upazila", "city", "union", "ward", "constituency"]);
const gone = (i: BoardItem) => i.state_label === "withdrawn" || i.state_label === "corrected";

export interface Sections { office: BoardItem[]; alerts: BoardItem[]; local: BoardItem[]; wider: BoardItem[]; events: BoardItem[] }
/**
 * One list into the sections of the page. An alert leaves after three days and an event after its day; a withdrawn or replaced notice is not on a board
 * (its own page says why). `wider` holds district, division and national notices; national ones only when asked.
 */
export function composeBoard(items: BoardItem[], now: Date, national: boolean): Sections {
  const live = items.filter((i) => !gone(i));
  const since = now.getTime() - ALERT_DAYS * 86_400_000;
  const notices = live.filter((i) => i.item_type === "notice" && i.state_label === "active");
  return {
    office: live.filter((i) => i.item_type === "announcement"),
    alerts: live.filter((i) => i.item_type === "alert" && Date.parse(i.published_at) >= since),
    local: notices.filter((i) => LOCAL_LEVELS.has(i.scope_level)),
    wider: notices.filter((i) => !LOCAL_LEVELS.has(i.scope_level) && (national || i.scope_level !== "national")),
    events: live.filter((i) => i.item_type === "event" && i.state_label === "active").sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? "")),
  };
}

/** What goes on the printed sheet: the latest items that are still current. */
export function printItems(items: BoardItem[], now: Date): BoardItem[] {
  const s = composeBoard(items, now, true);
  return [...s.alerts, ...s.office, ...s.local, ...s.wider, ...s.events].sort((a, b) => b.published_at.localeCompare(a.published_at)).slice(0, PRINT_ITEMS);
}
