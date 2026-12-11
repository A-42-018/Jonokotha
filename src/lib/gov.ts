import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { BODY_STATUSES, CATEGORY_BASES, DOMAIN_RE, GOV_KINDS, GOV_LEVELS, HOLDER_STATUSES, HOLDER_TITLES, SLUG_RE } from "./gov-rules";

/**
 * Government structure services (NT-G1, migration 0302). Public routes read only the views `public_gov_bodies` and `public_gov_office_holders` (verified
 * bodies; published or ended holders of verified bodies); they sit behind the server flag `gov_directory`. Admin routes write only through the audited
 * database functions, so the two-person rule (JK003 self_verification / self_review) is the database's, not this file's.
 */
const SLUG = z.string().regex(SLUG_RE, "invalid").max(80);
const HTTPS = z.string().trim().regex(/^https:\/\/\S+$/, "https only").max(500);
const DAY = z.iso.date();
const Kind = z.enum(GOV_KINDS);
const Level = z.enum(GOV_LEVELS);
const Title = z.enum(HOLDER_TITLES);

const PUBLIC_CACHE = { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" };
const BODY_COLS = "id,slug,country_code,kind,level,parent_slug,admin_unit_code,name_bn,name_en,short_name,website_url,notice_board_url,official_domains,source_url,source_checked_at,verified_at,is_demo";
const HOLDER_COLS = "id,body_slug,name_bn,name_en,title,portfolio_note,representative_id,photo_path,term_start,term_end,status,source_url,source_checked_at,published_at,is_demo";

/** Letters (any script), digits, spaces and a few marks only: the text goes into a PostgREST filter, so nothing else is let through. */
const cleanQuery = (s: string) => s.replace(/[^\p{L}\p{N}\s.'-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
const needRole = (c: Ctx, roles: readonly string[]) => { if (!c.actor || !roles.includes(c.actor.role)) throw new ApiError("forbidden", "You are not allowed to do this."); };
const ADMIN = ["admin"] as const;
const REVIEWER = ["admin", "moderator"] as const;

// ---- public --------------------------------------------------------------------------------------------------------------------------------------------

const BodiesQuery = z.object({
  kind: Kind.optional(), level: Level.optional(), parent: SLUG.optional(), q: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100), after: SLUG.optional(),
});
/** GET /gov/bodies: verified bodies, ordered by slug; `after` is the last slug of the previous page. */
export async function listBodies(c: Ctx): Promise<Result> {
  const sp = c.url.searchParams;
  const q = parse(BodiesQuery, { kind: sp.get("kind") ?? undefined, level: sp.get("level") ?? undefined, parent: sp.get("parent") ?? undefined, q: sp.get("q") ?? undefined, limit: sp.get("limit") ?? undefined, after: sp.get("after") ?? undefined });
  let sel = c.sb.from("public_gov_bodies").select(BODY_COLS).order("slug").limit(q.limit + 1);
  if (q.kind) sel = sel.eq("kind", q.kind);
  if (q.level) sel = sel.eq("level", q.level);
  if (q.parent) sel = sel.eq("parent_slug", q.parent);
  if (q.after) sel = sel.gt("slug", q.after);
  const text = q.q ? cleanQuery(q.q) : "";
  if (text) sel = sel.or(`name_en.ilike.%${text}%,name_bn.ilike.%${text}%,short_name.ilike.%${text}%`);
  const { data, error } = await sel;
  if (error) throw fromDbError(error);
  const rows = data ?? [];
  const items = rows.slice(0, q.limit);
  return { data: items, page: { next_cursor: rows.length > q.limit ? (items[items.length - 1] as { slug: string }).slug : null, limit: q.limit }, headers: PUBLIC_CACHE };
}

/** One verified body with its verified children, its office holders (current first, past after) and the agencies that name it; null when there is none. */
export async function queryBody(sb: SupabaseClient, slug: string) {
  const { data: body, error } = await sb.from("public_gov_bodies").select(BODY_COLS).eq("slug", slug).maybeSingle();
  if (error || !body) return { data: null, error };
  const [children, holders, agencies] = await Promise.all([
    sb.from("public_gov_bodies").select("slug,kind,level,name_bn,name_en,short_name").eq("parent_slug", slug).order("name_en").limit(500),
    sb.from("public_gov_office_holders").select(HOLDER_COLS).eq("body_slug", slug).order("term_start", { ascending: false }).limit(100),
    sb.from("agencies").select("key,name_bn,name_en,url").eq("gov_body_id", (body as unknown as { id: string }).id).order("name_en").limit(100),
  ]);
  const hs = (holders.data ?? []) as unknown as { status: string }[];
  return {
    data: { body, children: children.data ?? [], office_holders: { current: hs.filter((h) => h.status === "published"), past: hs.filter((h) => h.status === "ended") }, agencies: agencies.data ?? [] },
    error: children.error ?? holders.error ?? agencies.error,
  };
}

/** GET /gov/bodies/{slug}: one verified body with its children, office holders and agencies. */
export async function getBody(c: Ctx): Promise<Result> {
  const slug = SLUG.safeParse(c.params.slug);
  if (!slug.success) throw new ApiError("not_found", "Body not found.");
  const { data, error } = await queryBody(c.sb, slug.data);
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError("not_found", "Body not found.");
  return { data, headers: PUBLIC_CACHE };
}

/** The directory page: verified bodies by English name, optionally filtered by a typed name. */
export async function queryBodyList(sb: SupabaseClient, q?: string) {
  let sel = sb.from("public_gov_bodies").select(BODY_COLS).order("name_en").limit(500);
  const text = q ? cleanQuery(q) : "";
  if (text) sel = sel.or(`name_en.ilike.%${text}%,name_bn.ilike.%${text}%,short_name.ilike.%${text}%`);
  const { data, error } = await sel;
  return { data: data ?? [], error };
}

export async function queryHolder(sb: SupabaseClient, id: string) {
  const { data, error } = await sb.from("public_gov_office_holders").select(HOLDER_COLS).eq("id", id).maybeSingle();
  return { data, error };
}

/** The figures of one body (0308). The database hides small counts and returns null for a body that is not verified. */
export async function queryStats(sb: SupabaseClient, slug: string, months = 12) {
  const [stats, divisions] = await Promise.all([
    sb.rpc("public_gov_body_stats", { p_slug: slug, p_months: months }),
    sb.rpc("public_gov_body_division_stats", { p_slug: slug, p_months: months }),
  ]);
  return { data: { stats: stats.data ?? null, divisions: divisions.data ?? null }, error: stats.error ?? divisions.error };
}

const StatsQuery = z.object({ months: z.coerce.number().int().min(1).max(24).default(12) });
/** GET /gov/bodies/{slug}/stats */
export async function getBodyStats(c: Ctx): Promise<Result> {
  const slug = SLUG.safeParse(c.params.slug);
  if (!slug.success) throw new ApiError("not_found", "Body not found.");
  const q = parse(StatsQuery, { months: c.url.searchParams.get("months") ?? undefined });
  const { data, error } = await queryStats(c.sb, slug.data, q.months);
  if (error) throw fromDbError(error);
  if (!data.stats) throw new ApiError("not_found", "Body not found.");
  return { data, headers: PUBLIC_CACHE };
}

const HoldersQuery = z.object({ body: SLUG.optional(), title: Title.optional(), current: z.enum(["1", "0"]).optional(), limit: z.coerce.number().int().min(1).max(200).default(100) });
/** GET /gov/office-holders: published and ended holders of verified bodies. `current=1` leaves out past holders. */
export async function listOfficeHolders(c: Ctx): Promise<Result> {
  const sp = c.url.searchParams;
  const q = parse(HoldersQuery, { body: sp.get("body") ?? undefined, title: sp.get("title") ?? undefined, current: sp.get("current") ?? undefined, limit: sp.get("limit") ?? undefined });
  let sel = c.sb.from("public_gov_office_holders").select(HOLDER_COLS).order("term_start", { ascending: false }).order("id").limit(q.limit);
  if (q.body) sel = sel.eq("body_slug", q.body);
  if (q.title) sel = sel.eq("title", q.title);
  if (q.current === "1") sel = sel.eq("status", "published");
  const { data, error } = await sel;
  if (error) throw fromDbError(error);
  return { data: data ?? [], headers: PUBLIC_CACHE };
}

/** GET /gov/office-holders/{id} */
export async function getOfficeHolder(c: Ctx): Promise<Result> {
  const id = z.uuid().safeParse(c.params.id);
  if (!id.success) throw new ApiError("not_found", "Office holder not found.");
  const { data, error } = await c.sb.from("public_gov_office_holders").select(HOLDER_COLS).eq("id", id.data).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError("not_found", "Office holder not found.");
  return { data, headers: PUBLIC_CACHE };
}

// ---- admin ---------------------------------------------------------------------------------------------------------------------------------------------

const ADMIN_BODY_COLS = "id,slug,country_code,kind,level,parent_id,admin_unit_id,name_bn,name_en,short_name,website_url,notice_board_url,official_domains,source_url,source_checked_at,status,created_by,verified_by,verified_at,review_note,self_publish,is_demo,created_at,updated_at";
const AdminBodiesQuery = z.object({ status: z.enum(BODY_STATUSES).optional(), q: z.string().max(100).optional(), limit: z.coerce.number().int().min(1).max(200).default(100), after: SLUG.optional() });
/** GET /admin/gov/bodies: every body, drafts first. `created_by_me` tells the screen which drafts the signed-in person may NOT verify. */
export async function adminListBodies(c: Ctx): Promise<Result> {
  needRole(c, REVIEWER);
  const sp = c.url.searchParams;
  const q = parse(AdminBodiesQuery, { status: sp.get("status") ?? undefined, q: sp.get("q") ?? undefined, limit: sp.get("limit") ?? undefined, after: sp.get("after") ?? undefined });
  let sel = c.sb.from("gov_bodies").select(ADMIN_BODY_COLS).order("slug").limit(q.limit + 1);
  if (q.status) sel = sel.eq("status", q.status);
  if (q.after) sel = sel.gt("slug", q.after);
  const text = q.q ? cleanQuery(q.q) : "";
  if (text) sel = sel.or(`name_en.ilike.%${text}%,name_bn.ilike.%${text}%,slug.ilike.%${text}%`);
  const { data, error } = await sel;
  if (error) throw fromDbError(error);
  const rows = data ?? [];
  const items = rows.slice(0, q.limit).map((b) => ({ ...b, created_by_me: b.created_by === c.actor!.id }));
  return { data: items, page: { next_cursor: rows.length > q.limit ? items[items.length - 1].slug : null, limit: q.limit } };
}

const BodyFields = {
  slug: SLUG, kind: Kind, level: Level, name_bn: z.string().trim().min(2).max(200), name_en: z.string().trim().min(2).max(200),
  parent_slug: SLUG.nullable().optional(), admin_unit_code: z.string().regex(/^[A-Za-z0-9._-]{1,40}$/).nullable().optional(),
  short_name: z.string().trim().max(40).nullable().optional(), website_url: HTTPS.nullable().optional(), notice_board_url: HTTPS.nullable().optional(),
  official_domains: z.array(z.string().trim().toLowerCase().regex(DOMAIN_RE, "invalid domain")).max(20).optional(),
  source_url: HTTPS.nullable().optional(), source_checked_at: DAY.nullable().optional(), country_code: z.string().regex(/^[A-Z]{2}$/).optional(),
};
/** POST /admin/gov/bodies: create or edit one body (a draft until a different person verifies it). */
export async function adminSaveBody(c: Ctx): Promise<Result> {
  needRole(c, ADMIN);
  const b = parse(z.strictObject(BodyFields), c.body);
  const r = await rpc<{ action: string }>(c.sb, "gov_body_upsert", { p: b });
  return { status: r.action === "created" ? 201 : 200, data: r };
}

/** POST /admin/gov/bodies/{slug}/verify: `verify` (a different person), `reject`, `deactivate` or `reactivate`. */
export async function adminVerifyBody(c: Ctx): Promise<Result> {
  needRole(c, REVIEWER);
  const slug = SLUG.safeParse(c.params.slug);
  if (!slug.success) throw new ApiError("not_found", "Body not found.");
  const b = parse(z.strictObject({ decision: z.enum(["verify", "reject", "deactivate", "reactivate"]), note: z.string().trim().max(500).optional() }), c.body);
  return { data: await rpc(c.sb, "gov_body_verify", { p_slug: slug.data, p_decision: b.decision, p_note: b.note ?? null }) };
}

const ImportBody = z.strictObject({
  source: z.strictObject({ name: z.string().trim().min(3).max(200), url: HTTPS, license: z.string().trim().min(2).max(200), fetched_at: DAY }),
  items: z.array(z.strictObject({ ...BodyFields, is_demo: z.boolean().optional() })).min(1).max(500),
});
/** POST /admin/gov/import: a sourced list of bodies, parents first, at most 500. Imported bodies are drafts. */
export async function adminImportBodies(c: Ctx): Promise<Result> {
  needRole(c, ADMIN);
  const b = parse(ImportBody, c.body);
  return { status: 201, data: await rpc(c.sb, "gov_bodies_import", { p_source: b.source, p_items: b.items }) };
}

const ADMIN_HOLDER_COLS = "id,gov_body_id,name_bn,name_en,title,portfolio_note,representative_id,term_start,term_end,source_url,source_checked_at,status,created_by,reviewed_by,published_at,ended_at,withdraw_reason,is_demo,created_at,updated_at";
const AdminHoldersQuery = z.object({ status: z.enum(HOLDER_STATUSES).optional(), body: SLUG.optional(), limit: z.coerce.number().int().min(1).max(200).default(100) });
/** GET /admin/gov/office-holders: every holder with its body's slug and names. `created_by_me` marks drafts the signed-in person may NOT publish. */
export async function adminListHolders(c: Ctx): Promise<Result> {
  needRole(c, REVIEWER);
  const sp = c.url.searchParams;
  const q = parse(AdminHoldersQuery, { status: sp.get("status") ?? undefined, body: sp.get("body") ?? undefined, limit: sp.get("limit") ?? undefined });
  let sel = c.sb.from("gov_office_holders").select(`${ADMIN_HOLDER_COLS},gov_bodies!inner(slug,name_bn,name_en,status)`).order("created_at", { ascending: false }).limit(q.limit);
  if (q.status) sel = sel.eq("status", q.status);
  if (q.body) sel = sel.eq("gov_bodies.slug", q.body);
  const { data, error } = await sel;
  if (error) throw fromDbError(error);
  const items = (data ?? []).map((h) => {
    const b = (Array.isArray(h.gov_bodies) ? h.gov_bodies[0] : h.gov_bodies) as { slug: string; name_bn: string; name_en: string; status: string };
    const { gov_bodies: _b, ...rest } = h; void _b;
    return { ...rest, body: b, created_by_me: h.created_by === c.actor!.id };
  });
  return { data: items };
}

const HolderFields = {
  body_slug: SLUG, name_bn: z.string().trim().min(2).max(200), name_en: z.string().trim().min(2).max(200), title: Title,
  portfolio_note: z.string().trim().max(300).nullable().optional(), representative_id: z.uuid().nullable().optional(),
  term_start: DAY, source_url: HTTPS, source_checked_at: DAY,
};
/** POST /admin/gov/office-holders: a new draft, or (with `id`) an edit that sends the record back to draft. One source link per person. */
export async function adminSaveHolder(c: Ctx): Promise<Result> {
  needRole(c, ADMIN);
  const b = parse(z.strictObject({ id: z.uuid().optional(), ...HolderFields }), c.body);
  const r = await rpc<{ id: string }>(c.sb, "office_holder_save", { p: b });
  return { status: b.id ? 200 : 201, data: r };
}

/** POST /admin/gov/office-holders/{id}/{action}: `publish` (a different person), `end` ({term_end, note?}) or `withdraw` ({reason}). */
export async function adminHolderAction(c: Ctx): Promise<Result> {
  needRole(c, REVIEWER);
  const id = z.uuid().safeParse(c.params.id);
  if (!id.success) throw new ApiError("not_found", "Office holder not found.");
  switch (c.params.action) {
    case "publish": return { data: await rpc(c.sb, "office_holder_publish", { p_id: id.data }) };
    case "end": {
      const b = parse(z.strictObject({ term_end: DAY, note: z.string().trim().max(300).optional() }), c.body);
      return { data: await rpc(c.sb, "office_holder_end_term", { p_id: id.data, p_term_end: b.term_end, p_note: b.note ?? null }) };
    }
    case "withdraw": {
      const b = parse(z.strictObject({ reason: z.string().trim().min(5).max(500) }), c.body);
      return { data: await rpc(c.sb, "office_holder_withdraw", { p_id: id.data, p_reason: b.reason }) };
    }
    default: throw new ApiError("not_found", "Unknown action.");
  }
}

/** GET /admin/gov/category-map: the categories, each with the bodies mapped to it (for statistics only). */
export async function adminCategoryMap(c: Ctx): Promise<Result> {
  needRole(c, REVIEWER);
  const [cats, map] = await Promise.all([
    c.sb.from("issue_categories").select("slug,name_bn,name_en").eq("is_active", true).order("slug"),
    c.sb.from("category_gov_bodies").select("category,basis,note,gov_bodies!inner(slug,name_bn,name_en)").order("category").limit(1000),
  ]);
  for (const r of [cats, map]) if (r.error) throw fromDbError(r.error);
  return { data: { categories: cats.data ?? [], map: (map.data ?? []).map((m) => ({ category: m.category, basis: m.basis, note: m.note, body: Array.isArray(m.gov_bodies) ? m.gov_bodies[0] : m.gov_bodies })) } };
}

/** POST /admin/gov/category-map: set (or, with `remove`, remove) one category-to-body entry. It does not change how reports are routed. */
export async function adminSetCategory(c: Ctx): Promise<Result> {
  needRole(c, ADMIN);
  const b = parse(z.strictObject({ category: z.string().regex(/^[a-z0-9_-]{1,60}$/), body_slug: SLUG, basis: z.enum(CATEGORY_BASES).default("primary"), note: z.string().trim().max(300).nullable().optional(), remove: z.boolean().default(false) }), c.body);
  return { data: await rpc(c.sb, "set_category_body", { p_category: b.category, p_body: b.body_slug, p_basis: b.basis, p_note: b.note ?? null, p_remove: b.remove }) };
}

/** POST /admin/gov/agency-link: name the body an agency belongs to (`body_slug: null` removes the link). */
export async function adminLinkAgency(c: Ctx): Promise<Result> {
  needRole(c, ADMIN);
  const b = parse(z.strictObject({ agency: z.string().regex(/^[A-Za-z0-9._-]{1,60}$/), body_slug: SLUG.nullable() }), c.body);
  return { data: await rpc(c.sb, "link_agency_body", { p_agency: b.agency, p_body: b.body_slug }) };
}
