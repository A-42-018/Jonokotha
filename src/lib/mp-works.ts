import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { redactPii } from "./pii";

/**
 * MP works data (NT-W1, migration 0306). Public reads use only `public_mp_works()` and the view `public_area_events`; offices write only through the audited
 * functions `save_area_event`, `set_area_event_status` and `update_project_links`, which also apply the MP's approval rule. Nothing here invents a work or an event.
 */
const KEY = z.string().max(60).regex(/^[a-z0-9-]+$/, "invalid");
const UUID = z.uuid();
const REF = /^[A-Za-z0-9._-]{1,64}$/;
const PUBLIC_CACHE = { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" };
const NO_STORE = { "Cache-Control": "private, no-store" };

export const EVENT_KINDS = ["inauguration", "foundation_stone", "public_hearing", "camp", "meeting", "distribution", "other"] as const;
export const WORK_KINDS = ["road", "bridge", "drainage", "water_supply", "sanitation", "electricity", "school", "health", "market", "embankment", "religious_site", "community_space", "other"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export type WorkKind = (typeof WORK_KINDS)[number];

const refOf = (c: Ctx, name = "id") => { const v = c.params[name]; if (!REF.test(v ?? "")) throw new ApiError("not_found", "Not found."); return v; };

// ---- public --------------------------------------------------------------------------------------------------------------------------------------------

/** GET /representatives/{id}/works: ongoing, upcoming, recently completed, delayed steps, upcoming events and commitments due. Unknown or unverified MP = 404. */
export async function getMpWorks(c: Ctx): Promise<Result> {
  const id = UUID.safeParse(c.params.id);
  if (!id.success) throw new ApiError("not_found", "Representative not found.");
  const data = await rpc<Record<string, unknown> | null>(c.sb, "public_mp_works", { p_rep: id.data });
  if (!data) throw new ApiError("not_found", "Representative not found.");
  return { data, headers: PUBLIC_CACHE };
}

const DAY = z.iso.date();
const EventsQuery = z.object({
  constituency: KEY.optional(), kind: z.enum(EVENT_KINDS).optional(), from: DAY.optional(), to: DAY.optional(), project: z.string().regex(REF).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
const EVENT_COLS = "ref,constituency_key,representative_id,project_ref,kind,title,description,starts_at,ends_at,venue_text,status,cancel_reason,source_url,is_demo,published_at,updated_at";

async function readEvents(c: Ctx) {
  const sp = c.url.searchParams;
  const q = parse(EventsQuery, Object.fromEntries(["constituency", "kind", "from", "to", "project", "limit"].flatMap((k) => (sp.get(k) ? [[k, sp.get(k)]] : []))));
  let sel = c.sb.from("public_area_events").select(EVENT_COLS).order("starts_at", { ascending: true }).order("ref").limit(q.limit);
  // By default: from today on (a day back, so an event of this morning is still shown). `from` and `to` are dates.
  sel = sel.gte("starts_at", q.from ? `${q.from}T00:00:00Z` : new Date(Date.now() - 86_400_000).toISOString());
  if (q.to) sel = sel.lt("starts_at", `${q.to}T23:59:59Z`);
  if (q.constituency) sel = sel.eq("constituency_key", q.constituency);
  if (q.kind) sel = sel.eq("kind", q.kind);
  if (q.project) sel = sel.eq("project_ref", q.project);
  const { data, error } = await sel;
  if (error) throw fromDbError(error);
  return data ?? [];
}

/** GET /area-events?constituency=&kind=&from=&to=&project=&limit=: published events (and cancelled ones with their reason), soonest first. */
export async function listAreaEvents(c: Ctx): Promise<Result> {
  const rows = await readEvents(c);
  return { data: rows.map(({ is_demo, ...r }) => ({ ...r, is_sample: is_demo })), headers: PUBLIC_CACHE };
}

/** GET /area-events/ics: the same list as an iCalendar file, for a phone calendar. */
export async function areaEventsIcs(c: Ctx): Promise<Result> {
  const rows = await readEvents(c);
  return { raw: { body: buildIcs(rows), contentType: "text/calendar; charset=utf-8" }, headers: PUBLIC_CACHE };
}

// ---- iCalendar -----------------------------------------------------------------------------------------------------------------------------------------

export interface IcsEvent { ref: string; title: string; description: string | null; starts_at: string; ends_at: string | null; venue_text: string | null; status: string; cancel_reason?: string | null; source_url?: string | null; updated_at?: string | null }

/** Text values: backslash, semicolon, comma and line breaks are escaped (RFC 5545 3.3.11). */
export const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
/** Lines longer than 75 octets are folded with CRLF and one space. Counts bytes, never splits a multi-byte character. */
export function icsFold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let used = 0;
  let limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (used + n > limit) { out.push(cur); cur = " "; used = 1; limit = 75; }
    cur += ch; used += n;
  }
  out.push(cur);
  return out.join("\r\n");
}
const icsTime = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

/** A calendar of events. The time is UTC; a cancelled event keeps its place with STATUS:CANCELLED so a calendar app can strike it out. */
export function buildIcs(events: IcsEvent[], now = new Date()): string {
  const L: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Jonokotha//Area events//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const e of events) {
    const cancelled = e.status === "cancelled";
    const desc = [e.description, cancelled && e.cancel_reason ? `Cancelled: ${e.cancel_reason}` : null, e.source_url].filter(Boolean).join("\n");
    L.push("BEGIN:VEVENT", `UID:${e.ref}@jonokotha`, `DTSTAMP:${icsTime(e.updated_at ?? now.toISOString())}`, `DTSTART:${icsTime(e.starts_at)}`);
    if (e.ends_at) L.push(`DTEND:${icsTime(e.ends_at)}`);
    L.push(`SUMMARY:${icsEscape(e.title)}`);
    if (desc) L.push(`DESCRIPTION:${icsEscape(desc)}`);
    if (e.venue_text) L.push(`LOCATION:${icsEscape(e.venue_text)}`);
    L.push(`STATUS:${cancelled ? "CANCELLED" : "CONFIRMED"}`, "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(icsFold).join("\r\n") + "\r\n";
}

// ---- office --------------------------------------------------------------------------------------------------------------------------------------------

const OFFICE_COLS = "ref,kind,title,description,starts_at,ends_at,venue_text,source_url,status,cancel_reason,representative_id,project_id,published_at,created_at,updated_at,is_demo,constituencies(key),projects(ref)";
/** GET /office/area-events?constituency=: every event of the office's area, all statuses (RLS limits it to the office and administrators). */
export async function officeListEvents(c: Ctx): Promise<Result> {
  const q = parse(z.object({ constituency: KEY, status: z.enum(["draft", "pending_approval", "published", "cancelled"]).optional(), limit: z.coerce.number().int().min(1).max(100).default(50) }),
    Object.fromEntries([...c.url.searchParams.entries()]));
  const { data: area } = await c.sb.from("constituencies").select("id").eq("key", q.constituency).maybeSingle();
  if (!area) throw new ApiError("not_found", "Area not found.");
  let sel = c.sb.from("area_events").select(OFFICE_COLS).eq("constituency_id", (area as { id: string }).id).order("starts_at", { ascending: false }).limit(q.limit);
  if (q.status) sel = sel.eq("status", q.status);
  const { data, error } = await sel;
  if (error) throw fromDbError(error);
  return { data: (data ?? []).map(shapeOffice), headers: NO_STORE };
}

type OfficeRow = { constituencies?: unknown; projects?: unknown; is_demo?: boolean } & Record<string, unknown>;
function shapeOffice(r: unknown) {
  const { constituencies, projects, is_demo, ...rest } = r as OfficeRow;
  const one = <T,>(v: unknown) => (Array.isArray(v) ? v[0] : v) as T | null | undefined;
  return { ...rest, constituency_key: one<{ key: string }>(constituencies)?.key ?? null, project_ref: one<{ ref: string }>(projects)?.ref ?? null, is_sample: !!is_demo };
}

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const Instant = z.iso.datetime({ offset: true });
const HTTPS = z.string().trim().regex(/^https:\/\/\S+$/, "https only").max(500);
const Fields = {
  kind: z.enum(EVENT_KINDS), title: text(5, 150), description: z.string().trim().max(1500).nullable().optional(), starts_at: Instant, ends_at: Instant.nullable().optional(),
  venue_text: z.string().trim().max(200).nullable().optional(), source_url: HTTPS.nullable().optional(), project_ref: z.string().regex(REF).nullable().optional(),
  representative_id: UUID.nullable().optional(),
};
/** Free text in the title, description and venue goes through the same personal-data filter as announcements. */
function cleanText<T extends Record<string, unknown>>(b: T): T {
  const o: Record<string, unknown> = { ...b };
  for (const k of ["title", "description", "venue_text"]) if (typeof o[k] === "string") o[k] = redactPii(o[k] as string).text;
  return o as T;
}

/** The end of an event is never before its start (the database checks it as well). */
const endsAfterStart = (b: { starts_at?: string; ends_at?: string | null }) => !b.starts_at || !b.ends_at || Date.parse(b.ends_at) >= Date.parse(b.starts_at);
const ENDS_MSG = { message: "the end is before the start", path: ["ends_at"] };
const Create = z.strictObject({ constituency: KEY, publish: z.boolean().default(false), ...Fields }).refine(endsAfterStart, ENDS_MSG);
/** POST /office/area-events: a new event. `publish: true` publishes it, or sends it to the MP where approval is switched on (the answer says which). */
export async function officeCreateEvent(c: Ctx): Promise<Result> {
  const { constituency, publish, ...rest } = parse(Create, c.body);
  const out = await rpc<{ ref: string; status: string; approval_required: boolean }>(c.sb, "save_area_event", { p_constituency: constituency, p: cleanText(rest), p_publish: publish });
  return { status: 201, data: out, headers: NO_STORE };
}

const Edit = z.strictObject({
  constituency: KEY, publish: z.boolean().default(false),
  kind: Fields.kind.optional(), title: Fields.title.optional(), description: Fields.description, starts_at: Fields.starts_at.optional(), ends_at: Fields.ends_at,
  venue_text: Fields.venue_text, source_url: Fields.source_url, project_ref: Fields.project_ref, representative_id: Fields.representative_id,
}).refine(endsAfterStart, ENDS_MSG);
/** PATCH /office/area-events/{ref}: change an event. A draft can also be published here. A published event in an approval area waits for the MP. */
export async function officeEditEvent(c: Ctx): Promise<Result> {
  const ref = refOf(c);
  const { constituency, publish, ...rest } = parse(Edit, c.body);
  const out = await rpc(c.sb, "save_area_event", { p_constituency: constituency, p: { ...cleanText(rest), ref }, p_publish: publish });
  return { data: out, headers: NO_STORE };
}

/** POST /office/area-events/{ref} {status: cancelled | draft, reason?}: cancel (the reason is public) or take a waiting event back to draft. */
export async function officeEventStatus(c: Ctx): Promise<Result> {
  const ref = refOf(c);
  const b = parse(z.strictObject({ status: z.enum(["cancelled", "draft"]), reason: text(5, 300).optional() }), c.body);
  if (b.status === "cancelled" && !b.reason) throw new ApiError("validation_failed", "A reason is needed.", { reason: "required_or_invalid" });
  return { data: await rpc(c.sb, "set_area_event_status", { p_ref: ref, p_status: b.status, p_reason: b.reason ? redactPii(b.reason).text : null }), headers: NO_STORE };
}

const Links = z.strictObject({
  representative_id: UUID.nullable().optional(), implementing_body_slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80).nullable().optional(),
  agency_key: z.string().regex(/^[A-Za-z0-9._-]{1,60}$/).nullable().optional(), work_kind: z.enum(WORK_KINDS).nullable().optional(),
  location_text: z.string().trim().max(200).nullable().optional(), lat: z.number().min(-90).max(90).nullable().optional(), lng: z.number().min(-180).max(180).nullable().optional(),
}).refine((b) => (b.lat == null) === (b.lng == null), { message: "latitude and longitude go together", path: ["lat"] }).refine((b) => Object.keys(b).length > 0, { message: "nothing to change" });
/** POST /office/projects/{ref}/links: the MP, the implementing body, the agency, the kind and an approximate place of a project. Waits for the MP where approval is on. */
export async function updateProjectLinks(c: Ctx): Promise<Result> {
  const ref = refOf(c, "ref");
  const b = parse(Links, c.body);
  const links = { ...b, ...(typeof b.location_text === "string" ? { location_text: redactPii(b.location_text).text } : {}) };
  return { data: await rpc(c.sb, "update_project_links", { p_ref: ref, p_links: links }), headers: NO_STORE };
}
