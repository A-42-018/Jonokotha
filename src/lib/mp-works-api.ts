import { api } from "@/lib/api-client";
import { lookupByArea, type ApiRep } from "@/lib/mp-api";

/**
 * Browser side of NT-W1 (docs/api-v1.md, "MP works data and area events"). The office screen for events and the project link form use these.
 * The kind lists repeat the server lists on purpose (the server file cannot be loaded in the browser); a unit test keeps the two the same.
 */
const enc = encodeURIComponent;

export const EVENT_KINDS = ["inauguration", "foundation_stone", "public_hearing", "camp", "meeting", "distribution", "other"] as const;
export const WORK_KINDS = ["road", "bridge", "drainage", "water_supply", "sanitation", "electricity", "school", "health", "market", "embankment", "religious_site", "community_space", "other"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export type WorkKind = (typeof WORK_KINDS)[number];
export type EventStatus = "draft" | "pending_approval" | "published" | "cancelled";

export interface OfficeEvent {
  ref: string; kind: EventKind; title: string; description: string | null; starts_at: string; ends_at: string | null; venue_text: string | null; source_url: string | null;
  status: EventStatus; cancel_reason: string | null; project_ref: string | null; representative_id: string | null; published_at: string | null; is_sample: boolean;
}
export const fetchOfficeEvents = (constituency: string) => api<OfficeEvent[]>(`/office/area-events?${new URLSearchParams({ constituency, limit: "50" })}`).then((r) => r.data);

// ---- Times: people type Bangladesh time; the server keeps an instant -------------------------------------------------------------------------------------------
const DHAKA_MS = 6 * 3_600_000;
/** "2027-01-15T10:30" typed in Bangladesh time -> "2027-01-15T04:30:00.000Z". Empty or invalid -> null. */
export function fromDhakaInput(v: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - DHAKA_MS;
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}
/** An instant -> the value of a datetime-local field in Bangladesh time. */
export function toDhakaInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "" : new Date(t + DHAKA_MS).toISOString().slice(0, 16);
}

// ---- Event form ------------------------------------------------------------------------------------------------------------------------------------------------
export interface EventForm { kind: string; title: string; description: string; starts_at: string; ends_at: string; venue_text: string; source_url: string; project_ref: string }
export const emptyEventForm = (): EventForm => ({ kind: "meeting", title: "", description: "", starts_at: "", ends_at: "", venue_text: "", source_url: "", project_ref: "" });
export const eventToForm = (e: OfficeEvent): EventForm => ({
  kind: e.kind, title: e.title, description: e.description ?? "", starts_at: toDhakaInput(e.starts_at), ends_at: toDhakaInput(e.ends_at), venue_text: e.venue_text ?? "", source_url: e.source_url ?? "", project_ref: e.project_ref ?? "",
});
export type EventFormError = "title" | "starts_at" | "ends_at" | "source_url";
/** The checks the form makes before sending; the server and the database check again. */
export function eventFormErrors(f: EventForm): Partial<Record<EventFormError, true>> {
  const e: Partial<Record<EventFormError, true>> = {};
  if (f.title.trim().length < 5) e.title = true;
  const s = fromDhakaInput(f.starts_at);
  if (!s) e.starts_at = true;
  if (f.ends_at.trim()) { const en = fromDhakaInput(f.ends_at); if (!en || (s && Date.parse(en) <= Date.parse(s))) e.ends_at = true; }
  if (f.source_url.trim() && !/^https:\/\/\S+$/.test(f.source_url.trim())) e.source_url = true;
  return e;
}
/** The body of POST (new) and PATCH (change). Empty optional fields are sent as null on a change, so a cleared field is cleared. */
export function eventBody(f: EventForm, constituency: string, publish: boolean, editing: boolean) {
  const opt = (v: string) => (v.trim() ? v.trim() : editing ? null : undefined);
  const body: Record<string, unknown> = {
    constituency, publish, kind: f.kind, title: f.title.trim(), starts_at: fromDhakaInput(f.starts_at),
    description: opt(f.description), ends_at: f.ends_at.trim() ? fromDhakaInput(f.ends_at) : editing ? null : undefined,
    venue_text: opt(f.venue_text), source_url: opt(f.source_url), project_ref: opt(f.project_ref),
  };
  for (const k of Object.keys(body)) if (body[k] === undefined) delete body[k];
  return body;
}
export interface SaveEventResult { ref: string; status: EventStatus; approval_required: boolean }
export const createEvent = (body: Record<string, unknown>, key: string) => api<SaveEventResult>("/office/area-events", { body, idempotencyKey: key }).then((r) => r.data);
export const changeEvent = (ref: string, body: Record<string, unknown>) => api<SaveEventResult>(`/office/area-events/${enc(ref)}`, { method: "PATCH", body }).then((r) => r.data);
/** A cancellation needs a public reason of at least 5 characters (server rule). */
export const cancelNeedsReason = (reason: string) => reason.trim().length < 5;
export const cancelEvent = (ref: string, reason: string) => api<unknown>(`/office/area-events/${enc(ref)}`, { body: { status: "cancelled", reason: reason.trim() } });
export const eventBackToDraft = (ref: string) => api<unknown>(`/office/area-events/${enc(ref)}`, { body: { status: "draft" } });

// ---- Project links ---------------------------------------------------------------------------------------------------------------------------------------------
export interface LinkForm { representative_id: string; implementing_body_slug: string; agency_key: string; work_kind: string; location_text: string; lat: string; lng: string }
export const emptyLinkForm = (): LinkForm => ({ representative_id: "", implementing_body_slug: "", agency_key: "", work_kind: "", location_text: "", lat: "", lng: "" });
const num = (v: string) => { const n = Number(v.trim()); return v.trim() !== "" && Number.isFinite(n) ? n : null; };
export type LinkFormError = "lat" | "lng" | "latlng";
export function linkFormErrors(f: LinkForm): Partial<Record<LinkFormError, true>> {
  const e: Partial<Record<LinkFormError, true>> = {};
  const hasLat = f.lat.trim() !== "", hasLng = f.lng.trim() !== "";
  const lat = num(f.lat), lng = num(f.lng);
  if (hasLat && (lat === null || lat < -90 || lat > 90)) e.lat = true;
  if (hasLng && (lng === null || lng < -180 || lng > 180)) e.lng = true;
  if (hasLat !== hasLng) e.latlng = true;
  return e;
}
/** Only the fields the person filled in or cleared are sent; an empty field that was never set is left out. `before` is what the project already had. */
export function linkBody(f: LinkForm, before: Partial<LinkForm> = {}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const text = (k: "representative_id" | "implementing_body_slug" | "agency_key" | "work_kind" | "location_text") => {
    const now = f[k].trim(), was = (before[k] ?? "").trim();
    if (now !== was) out[k] = now === "" ? null : now;
  };
  text("representative_id"); text("implementing_body_slug"); text("agency_key"); text("work_kind"); text("location_text");
  const nowLat = f.lat.trim(), nowLng = f.lng.trim();
  if (nowLat !== (before.lat ?? "").trim() || nowLng !== (before.lng ?? "").trim()) { out.lat = num(nowLat); out.lng = num(nowLng); }
  return out;
}
export interface LinkResult { ref: string; approval_required?: boolean; changed?: boolean }
export const saveProjectLinks = (ref: string, body: Record<string, unknown>) => api<LinkResult>(`/office/projects/${enc(ref)}/links`, { body }).then((r) => r.data);
/** The MPs who serve the area (verified only), for the picker. */
export const fetchAreaReps = (constituency: string): Promise<ApiRep[]> => lookupByArea(constituency).then((l) => l.matches.flatMap((m) => m.representatives));

// ---- Approval queue: the payload of an event or link request ---------------------------------------------------------------------------------------------------
/** The payload of an approval request is `{changes: {...}}` for an event and `{links: {...}}` for project links; older requests carry the fields directly. */
export function approvalChangeEntries(change: Record<string, unknown> | null | undefined): [string, string][] {
  if (!change) return [];
  const inner = [change.changes, change.links].find((x) => x && typeof x === "object" && !Array.isArray(x)) as Record<string, unknown> | undefined;
  const src = inner ?? change;
  return Object.entries(src).map(([k, v]) => [k, v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v)]);
}
