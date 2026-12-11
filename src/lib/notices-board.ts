import { country } from "./country";
import { LISTING_KINDS, NOTICE_KINDS, type ListingSort, type NoticeKind } from "./notice-rules";
import type { NoticeFilter } from "./notices-public";

/** The shapes and plain rules of the notice pages (NT-P1). No server code, so components and tests can use it. */
export interface NoticeRow {
  ref: string; origin: "collector" | "office" | "admin"; kind: NoticeKind; title_bn: string | null; title_en: string | null; summary_bn: string | null; summary_en: string | null;
  summary_source: string | null; memo_no: string | null; issued_on: string | null; closes_at: string | null; closing_note: string | null; expires_at: string | null;
  published_at: string; is_urgent: boolean; scope_level: string; source_url: string | null; issuer_slug: string; issuer_name_bn: string; issuer_name_en: string;
  state_label: "active" | "closed" | "corrected" | "withdrawn"; corrected_by: string | null; withdraw_reason: string | null; has_files: boolean; is_demo: boolean;
}
export type NoticeFull = NoticeRow & { body_bn: string | null; body_en: string | null; source_checked_at: string | null; correction_of: string | null; correction_note: string | null };
export interface NoticeArea { unit_name_bn: string | null; unit_name_en: string | null; constituency_key: string | null; constituency_name_bn: string | null; constituency_name_en: string | null }
export interface NoticeFile { id: string; kind: string; mime_type: string | null; bytes: number | null; title: string | null }
export interface NoticeDetail { notice: NoticeFull; areas: NoticeArea[]; files: NoticeFile[] }

export { LISTING_KINDS };
export const BOARD_TABS = ["all", "mine", "national", "listings", "archive"] as const;
export type BoardTab = (typeof BOARD_TABS)[number];
export const PAGE_SIZE = 20;

export interface BoardQuery { tab: BoardTab; kind?: NoticeKind; q?: string; open: boolean; body?: string; cursor?: string; /** listings tab only */ sort?: ListingSort; district?: string }
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
/** The address bar, read strictly: anything unknown is dropped. */
export function parseBoardQuery(sp: Record<string, string | string[] | undefined>): BoardQuery {
  const tab = one(sp.tab), kind = one(sp.kind), body = one(sp.body), cursor = one(sp.cursor), district = one(sp.district);
  const listing = tab === "listings";
  return {
    ...(listing && one(sp.sort) === "closing" ? { sort: "closing" as const } : {}),
    ...(listing && district && /^[A-Za-z0-9_.-]{1,40}$/.test(district) ? { district } : {}),
    tab: (BOARD_TABS as readonly string[]).includes(tab ?? "") ? (tab as BoardTab) : "all",
    kind: (NOTICE_KINDS as readonly string[]).includes(kind ?? "") ? (kind as NoticeKind) : undefined,
    q: one(sp.q)?.slice(0, 80),
    open: one(sp.open) === "1",
    body: body && /^[a-z0-9-]{1,80}$/.test(body) ? body : undefined,
    cursor: cursor && /^[A-Za-z0-9_=-]{1,200}$/.test(cursor) ? cursor : undefined,
  };
}
/** The link for the same view with some parts changed. A changed view starts at the newest again. */
export function boardHref(q: BoardQuery, change: Partial<BoardQuery> = {}): string {
  const v = { ...q, cursor: undefined, ...change };
  const p = new URLSearchParams();
  if (v.tab !== "all") p.set("tab", v.tab);
  if (v.kind) p.set("kind", v.kind);
  if (v.q) p.set("q", v.q);
  if (v.open) p.set("open", "1");
  if (v.body) p.set("body", v.body);
  if (v.tab === "listings" && v.district) p.set("district", v.district);
  if (v.tab === "listings" && v.sort === "closing") p.set("sort", v.sort);
  if (v.cursor) p.set("cursor", v.cursor);
  const s = p.toString();
  return s ? `/notices?${s}` : "/notices";
}

export function boardFilter(q: BoardQuery, area: string | null): NoticeFilter {
  const listing = q.tab === "listings";
  const kind = listing && q.kind && !LISTING_KINDS.includes(q.kind) ? undefined : q.kind;
  return {
    limit: PAGE_SIZE, cursor: q.cursor, q: q.q, open: q.open, body: q.body,
    ...(q.sort ? { sort: q.sort } : {}), ...(q.district ? { district: q.district } : {}),
    kind, kinds: listing && !kind ? LISTING_KINDS : undefined,
    constituency: q.tab === "mine" ? area ?? undefined : undefined, national: q.tab === "mine" ? false : undefined,
    scope: q.tab === "national" ? "national" : undefined,
    period: q.tab === "archive" ? "archive" : "current",
  };
}

/** Whole calendar days from today to the closing day in the country's time zone: 0 on the closing day, negative afterwards. */
export function closingDays(closesAt: string, now: Date): number {
  const day = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", { timeZone: country().timezone }));
  return Math.round((day(new Date(closesAt)) - day(now)) / 86_400_000);
}

/** The text in the reader's language, falling back to the other one, and which language it is (for the `lang` attribute). */
export function pickText(lang: "bn" | "en", bn: string | null, en: string | null): { text: string; lang: "bn" | "en" } {
  if (lang === "en") return en ? { text: en, lang: "en" } : { text: bn ?? "", lang: "bn" };
  return bn ? { text: bn, lang: "bn" } : { text: en ?? "", lang: "en" };
}
