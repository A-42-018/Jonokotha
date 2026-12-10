import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { ApiError, fromDbError, parse, type Ctx, type Result } from "./api";
import { KEY_RE } from "./constituency";
import { buildFeed, FEED_TYPES, type FeedFormat, type FeedItem } from "./feed-xml";
import { SLUG_RE } from "./gov-rules";
import { NOTICE_KINDS, SCOPE_LEVELS } from "./notice-rules";
import { decodeCursor, encodeCursor, PageQuery } from "./pagination";
import { serviceClient } from "./supabase/service";

/**
 * The public read side of notices (NT-N2, migration 0307). Everything here reads the public views and functions only, so a draft, a collected, rejected or
 * hidden notice cannot appear whatever the request says. The one exception is the file route: after the public view has shown that the file is public,
 * the server (service role) reads its storage path to make a short-lived link.
 */
export const PUBLIC_CACHE = { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" };
export const FEED_CACHE = { "Cache-Control": "public, max-age=900, s-maxage=900" };
const NOTICE_BUCKET = "notice-files";
export const SIGNED_SECONDS = 600;
const FEED_ITEMS = 50;
const BOARD_KINDS = [...NOTICE_KINDS, "announcement", "alert", "inauguration", "foundation_stone", "camp", "meeting", "distribution", "other"] as const;

export const NOTICE_LIST_COLS = "ref,origin,kind,topics,title_bn,title_en,summary_bn,summary_en,summary_source,memo_no,issued_on,closes_at,closing_note,expires_at,published_at,is_urgent,scope_level,source_url,issuer_slug,issuer_name_bn,issuer_name_en,state_label,verified_publisher,corrected_by,withdraw_reason,has_files,is_demo";
const DETAIL_COLS = `${NOTICE_LIST_COLS},country_code,body_bn,body_en,source_checked_at,correction_of,correction_note,withdrawn_at,updated_at`;
const AREA_COLS = "unit_code,unit_level,unit_name_bn,unit_name_en,constituency_key,constituency_name_bn,constituency_name_en";
const FILE_COLS = "id,kind,url,mime_type,bytes,title";

const REF = /^NT-\d{4}-\d{1,12}$/;
const SLUG = z.string().regex(SLUG_RE, "invalid").max(80);
const SEAT = z.string().regex(KEY_RE, "invalid");
const flag = z.enum(["0", "1"]);
const params = (c: Ctx, keys: string[]) => Object.fromEntries(keys.map((k) => [k, c.url.searchParams.get(k) ?? undefined]));
const cleanQuery = (s: string) => s.replace(/[^\p{L}\p{M}\p{N}\s./-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);

type Row = { ref: string; published_at: string } & Record<string, unknown>;
/** limit+1 rows ordered by (the sort column, ref) become a page; the cursor carries both. */
export function noticePage(rows: Row[], limit: number, by: "published_at" | "closes_at" = "published_at") {
  const items = rows.slice(0, limit);
  const last = items[items.length - 1];
  return { items, page: { next_cursor: rows.length > limit && last ? encodeCursor(String(last[by]), last.ref) : null, limit } };
}
const after = (cursor: string | undefined) => (cursor ? decodeCursor(cursor) : null);

const ListQuery = PageQuery.extend({
  kind: z.enum(NOTICE_KINDS).optional(), body: SLUG.optional(), constituency: SEAT.optional(), q: z.string().max(100).optional(),
  open: flag.optional(), scope: z.enum(SCOPE_LEVELS).optional(), national: flag.optional(),
});
export interface NoticeFilter {
  kind?: string; kinds?: readonly string[]; body?: string; constituency?: string; national?: boolean; scope?: string; open?: boolean; q?: string; cursor?: string; limit: number;
  /** "current" leaves out expired notices, "archive" lists only them. Without it both are listed. */
  period?: "current" | "archive";
  /** "closing": only notices whose closing time is still ahead, the nearest first. Otherwise the newest first. */
  sort?: "newest" | "closing";
  /** Only notices addressed to this district itself (its code). Notices addressed to a place inside it are not found this way. */
  district?: string;
}
/** The public list: published and withdrawn notices, newest first, with `limit` + 1 rows so the caller can tell whether there is another page. */
export async function queryNotices(sb: SupabaseClient, f: NoticeFilter, now: Date = new Date()) {
  let inDistrict: string[] | null = null;
  if (f.district) {
    const found = await sb.from("public_notice_areas").select("ref").eq("unit_level", "district").eq("unit_code", f.district).order("ref", { ascending: false }).limit(300);
    if (found.error) return { data: [] as Row[], error: found.error };
    inDistrict = [...new Set(((found.data ?? []) as { ref: string }[]).map((x) => x.ref))];
    if (inDistrict.length === 0) return { data: [] as Row[], error: null };
  }
  const from = f.constituency
    ? sb.rpc("public_area_notices", { p_constituency: f.constituency, p_include_national: f.national !== false }).select(NOTICE_LIST_COLS)
    : sb.from("public_notices").select(NOTICE_LIST_COLS);
  const closing = f.sort === "closing";
  let sel = closing
    ? from.order("closes_at", { ascending: true }).order("ref", { ascending: true }).limit(f.limit + 1).gte("closes_at", now.toISOString())
    : from.order("published_at", { ascending: false }).order("ref", { ascending: false }).limit(f.limit + 1);
  if (inDistrict) sel = sel.in("ref", inDistrict);
  if (f.kind) sel = sel.eq("kind", f.kind);
  if (f.kinds) sel = sel.in("kind", [...f.kinds]);
  if (f.body) sel = sel.eq("issuer_slug", f.body);
  if (f.scope) sel = sel.eq("scope_level", f.scope);
  if (f.open) sel = sel.eq("state_label", "active");
  if (f.period === "current") sel = sel.or(`expires_at.is.null,expires_at.gte.${now.toISOString()}`);
  if (f.period === "archive") sel = sel.lt("expires_at", now.toISOString());
  const text = f.q ? cleanQuery(f.q) : "";
  if (text) sel = sel.or(`title_bn.ilike."%${text}%",title_en.ilike."%${text}%",memo_no.ilike."%${text}%"`);
  const k = after(f.cursor);
  if (k) {
    sel = sel.or(closing
      ? `closes_at.gt.${k.createdAt},and(closes_at.eq.${k.createdAt},ref.gt.${k.ref})`
      : `published_at.lt.${k.createdAt},and(published_at.eq.${k.createdAt},ref.lt.${k.ref})`);
  }
  const { data, error } = await sel;
  return { data: (data ?? []) as unknown as Row[], error };
}

export interface District { code: string; name_bn: string; name_en: string }
/** The districts that at least one public notice is addressed to, so the filter never offers an empty choice. */
export async function queryDistricts(sb: SupabaseClient) {
  const { data, error } = await sb.from("public_notice_areas").select("unit_code,unit_name_bn,unit_name_en").eq("unit_level", "district").limit(1000);
  const seen = new Map<string, District>();
  for (const r of (data ?? []) as { unit_code: string; unit_name_bn: string; unit_name_en: string }[]) seen.set(r.unit_code, { code: r.unit_code, name_bn: r.unit_name_bn, name_en: r.unit_name_en });
  return { data: [...seen.values()].sort((a, b) => a.name_en.localeCompare(b.name_en)), error };
}

/** GET /notices: published and withdrawn notices, newest first. */
export async function listPublicNotices(c: Ctx): Promise<Result> {
  const q = parse(ListQuery, params(c, ["kind", "body", "constituency", "q", "open", "scope", "national", "limit", "cursor"]));
  const { data, error } = await queryNotices(c.sb, { kind: q.kind, body: q.body, constituency: q.constituency, national: q.national !== "0", scope: q.scope, open: q.open === "1", q: q.q, cursor: q.cursor, limit: q.limit });
  if (error) throw fromDbError(error);
  const { items, page } = noticePage(data, q.limit);
  return { data: items, page, headers: PUBLIC_CACHE };
}

/** One notice with its areas and public files, or null when the public view has no such notice. */
export async function queryNotice(sb: SupabaseClient, ref: string) {
  if (!REF.test(ref)) return { data: null, error: null };
  const { data: notice, error } = await sb.from("public_notices").select(DETAIL_COLS).eq("ref", ref).maybeSingle();
  if (error || !notice) return { data: null, error };
  const [areas, files] = await Promise.all([
    sb.from("public_notice_areas").select(AREA_COLS).eq("ref", ref).limit(100),
    sb.from("public_notice_files").select(FILE_COLS).eq("ref", ref).order("created_at").limit(10),
  ]);
  return { data: { notice: notice as unknown as Record<string, unknown>, areas: areas.data ?? [], files: files.data ?? [] }, error: areas.error ?? files.error };
}

const refParam = (c: Ctx) => { if (!REF.test(c.params.ref ?? "")) throw new ApiError("not_found", "Notice not found."); return c.params.ref; };

/** GET /notices/{ref}: one notice with its areas and public files. A withdrawn one is a tombstone. */
export async function getPublicNotice(c: Ctx): Promise<Result> {
  const { data, error } = await queryNotice(c.sb, refParam(c));
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError("not_found", "Notice not found.");
  return { data, headers: PUBLIC_CACHE };
}

const redirect = (location: string): Result => ({ status: 302, raw: { body: "", contentType: "text/plain; charset=utf-8" }, headers: { location, "cache-control": "private, no-store" } });

/** GET /notices/{ref}/files/{id}: redirect to the official link, or to a 10-minute signed link for a stored file. */
export async function openNoticeFile(c: Ctx): Promise<Result> {
  const ref = refParam(c);
  const id = z.uuid().safeParse(c.params.id);
  if (!id.success) throw new ApiError("not_found", "File not found.");
  const { data, error } = await c.sb.from("public_notice_files").select("id,kind,url").eq("ref", ref).eq("id", id.data).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError("not_found", "File not found.");
  const file = data as { kind: string; url: string | null };
  if (file.kind === "link" && file.url?.startsWith("https://")) return redirect(file.url);
  const svc = serviceClient();
  if (!svc) throw new ApiError("unavailable", "Files cannot be opened right now.");
  const stored = await svc.from("notice_files").select("storage_path").eq("id", id.data).maybeSingle();
  const path = (stored.data as { storage_path: string | null } | null)?.storage_path;
  if (stored.error || !path) throw new ApiError("not_found", "File not found.");
  const signed = await svc.storage.from(NOTICE_BUCKET).createSignedUrl(path, SIGNED_SECONDS);
  if (signed.error || !signed.data?.signedUrl) throw new ApiError("unavailable", "Files cannot be opened right now.");
  return redirect(signed.data.signedUrl);
}

// ---- feeds -------------------------------------------------------------------------------------------------------------------------------------------------

const siteOrigin = (c: Ctx) => (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || c.url.origin).replace(/\/+$/, "");
type FeedRow = { ref: string; kind: string; title_bn: string | null; title_en: string | null; summary_bn: string | null; summary_en: string | null; published_at: string; updated_at?: string | null; issuer_name_bn: string; issuer_name_en: string; state_label: string };
const FEED_COLS = "ref,kind,title_bn,title_en,summary_bn,summary_en,published_at,updated_at,issuer_name_bn,issuer_name_en,state_label";

export function feedItems(rows: FeedRow[], origin: string, lang: "bn" | "en"): FeedItem[] {
  const pick = (bn: string | null, en: string | null) => (lang === "en" ? en || bn : bn || en) ?? "";
  return rows.filter((r) => r.state_label !== "withdrawn").map((r) => ({
    id: r.ref, url: `${origin}/notices/${r.ref}`, title: pick(r.title_bn, r.title_en), summary: pick(r.summary_bn, r.summary_en), published: r.published_at,
    updated: r.updated_at, author: pick(r.issuer_name_bn, r.issuer_name_en), category: r.kind,
  }));
}
function feedResult(c: Ctx, format: FeedFormat, lang: "bn" | "en", rows: FeedRow[], title: string): Result {
  const origin = siteOrigin(c);
  const description = lang === "en" ? "Official notices, each with a link to its source." : "সরকারি নোটিশ, প্রতিটির সঙ্গে মূল উৎসের লিংক।";
  const body = buildFeed(format, { title, description, lang, siteUrl: `${origin}/notices`, selfUrl: `${origin}${c.url.pathname}${c.url.search}` }, feedItems(rows, origin, lang));
  return { raw: { body, contentType: FEED_TYPES[format] }, headers: FEED_CACHE };
}

const FeedQuery = z.object({ format: z.enum(["atom", "rss"]).default("atom"), lang: z.enum(["bn", "en"]).default("bn"), kind: z.enum(NOTICE_KINDS).optional(), body: SLUG.optional() });
/** GET /notices/feed?format=atom|rss: the latest notices for feed readers. */
export async function noticeFeedXml(c: Ctx): Promise<Result> {
  const q = parse(FeedQuery, params(c, ["format", "lang", "kind", "body"]));
  let sel = c.sb.from("public_notices").select(FEED_COLS).neq("state_label", "withdrawn").order("published_at", { ascending: false }).limit(FEED_ITEMS);
  if (q.kind) sel = sel.eq("kind", q.kind);
  if (q.body) sel = sel.eq("issuer_slug", q.body);
  const { data, error } = await sel;
  if (error) throw fromDbError(error);
  return feedResult(c, q.format, q.lang, (data ?? []) as unknown as FeedRow[], q.lang === "en" ? "Jonokotha: government notices" : "জনকথা: সরকারি নোটিশ");
}

const BodyFeedQuery = PageQuery.extend({ format: z.enum(["json", "atom", "rss"]).default("json"), lang: z.enum(["bn", "en"]).default("bn"), descendants: flag.optional() });
/** GET /gov/bodies/{slug}/feed: the notices of one verified body (and of the bodies under it with descendants=1), as JSON or as a feed. */
export async function bodyFeed(c: Ctx): Promise<Result> {
  const slug = SLUG.safeParse(c.params.slug);
  if (!slug.success) throw new ApiError("not_found", "Body not found.");
  const q = parse(BodyFeedQuery, params(c, ["format", "lang", "descendants", "limit", "cursor"]));
  const body = await c.sb.from("public_gov_bodies").select("slug,name_bn,name_en").eq("slug", slug.data).maybeSingle();
  if (body.error) throw fromDbError(body.error);
  if (!body.data) throw new ApiError("not_found", "Body not found.");
  const k = after(q.format === "json" ? q.cursor : undefined);
  const { data, error } = await c.sb.rpc("public_body_feed", {
    p_slug: slug.data, p_include_descendants: q.descendants === "1", p_limit: q.format === "json" ? q.limit + 1 : FEED_ITEMS,
    p_before: k?.createdAt ?? null, p_before_ref: k?.ref ?? null,
  });
  if (error) throw fromDbError(error);
  if (q.format === "json") {
    const { items, page } = noticePage((data ?? []) as Row[], q.limit);
    return { data: items, page, headers: PUBLIC_CACHE };
  }
  const names = body.data as { name_bn: string; name_en: string };
  return feedResult(c, q.format, q.lang, (data ?? []) as FeedRow[], q.lang === "en" ? names.name_en : names.name_bn);
}

// ---- the board of one area and the signed-in person's list ---------------------------------------------------------------------------------------------------

const BoardQuery = PageQuery.extend({ kinds: z.string().max(300).optional(), national: flag.optional() });
/** GET /board/{constituency}: notices, MP office announcements and alerts, and events for one area. */
export async function areaBoard(c: Ctx): Promise<Result> {
  const seat = SEAT.safeParse(c.params.constituency);
  if (!seat.success) throw new ApiError("not_found", "Area not found.");
  const q = parse(BoardQuery, params(c, ["kinds", "national", "limit", "cursor"]));
  const kinds = q.kinds ? [...new Set(q.kinds.split(",").map((s) => s.trim()).filter(Boolean))] : null;
  const known = new Set<string>([...BOARD_KINDS, "notice", "event"]);
  if (kinds?.some((k) => !known.has(k))) throw new ApiError("validation_failed", "Unknown kind.", { kinds: "invalid" });
  const area = await c.sb.from("constituencies").select("key").eq("key", seat.data).maybeSingle();
  if (area.error) throw fromDbError(area.error);
  if (!area.data) throw new ApiError("not_found", "Area not found.");
  const k = after(q.cursor);
  const { data, error } = await c.sb.rpc("public_area_board", {
    p_constituency: seat.data, p_kinds: kinds, p_include_national: q.national !== "0", p_limit: q.limit + 1, p_before: k?.createdAt ?? null, p_before_ref: k?.ref ?? null,
  });
  if (error) throw fromDbError(error);
  const { items, page } = noticePage((data ?? []) as Row[], q.limit);
  return { data: items, page, headers: PUBLIC_CACHE };
}

/** GET /me/notice-feed: notices from the bodies, kinds and areas the signed-in person follows. */
export async function myNoticeFeed(c: Ctx): Promise<Result> {
  const q = parse(PageQuery, params(c, ["limit", "cursor"]));
  const k = after(q.cursor);
  const { data, error } = await c.sb.rpc("me_notice_feed", { p_limit: q.limit + 1, p_before: k?.createdAt ?? null, p_before_ref: k?.ref ?? null });
  if (error) throw fromDbError(error);
  const { items, page } = noticePage((data ?? []) as Row[], q.limit);
  return { data: items, page, headers: { "Cache-Control": "private, no-store" } };
}
