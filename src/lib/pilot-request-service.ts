import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { BUYER_TYPES, REQUEST_STATUSES, isContact } from "./pilot-request";
import { serviceClient } from "./supabase/service";

/**
 * "Request a pilot" (BM-4, migration 0145). A visitor has no account, so the server writes through a database function
 * that only the service role may call: the route's rate limit cannot be skipped by calling the database directly.
 * Reading and changing requests is for administrators; the database checks that and writes the audit row.
 */
const Body = z.strictObject({
  organisation: z.string().trim().min(2).max(120),
  buyer_type: z.enum(BUYER_TYPES),
  area: z.string().trim().max(120).optional(),
  contact_name: z.string().trim().min(2).max(80),
  contact: z.string().trim().min(5).max(120).refine(isContact, "invalid"),
  message: z.string().trim().max(1000).optional(),
  consent: z.literal(true),
  lang: z.enum(["bn", "en"]).default("bn"),
  /** Hidden from people. Only a script fills it in. */
  website: z.string().max(200).optional(),
});

/** The migration is not applied to every database yet: say "unavailable" rather than "something went wrong". */
const NOT_THERE = new Set(["PGRST202", "42883", "42P01"]);
const unavailable = () => new ApiError("unavailable", "Pilot requests cannot be saved here yet.");
const admin = (c: Ctx) => { if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only."); };
const idParam = (c: Ctx) => { const r = z.uuid().safeParse(c.params.id); if (!r.success) throw new ApiError("not_found", "Not found."); return r.data; };

export async function submitPilotRequest(c: Ctx): Promise<Result> {
  const b = parse(Body, c.body);
  if (b.website) return { status: 201, data: { received: true } };
  const svc = serviceClient();
  if (!svc) throw unavailable();
  const { error } = await svc.rpc("submit_pilot_request", {
    p_organisation: b.organisation, p_buyer_type: b.buyer_type, p_area: b.area || null, p_contact_name: b.contact_name,
    p_contact: b.contact, p_message: b.message || null, p_lang: b.lang, p_consent: b.consent,
  });
  if (error) {
    if (NOT_THERE.has(error.code)) throw unavailable();
    if (error.code === "JK003") throw new ApiError("rate_limited", "Too many requests today.");
    throw fromDbError(error);
  }
  return { status: 201, data: { received: true } };
}

export async function listPilotRequests(c: Ctx): Promise<Result> {
  admin(c);
  const { data, error } = await c.sb.rpc("list_pilot_requests");
  if (error) throw NOT_THERE.has(error.code) ? unavailable() : fromDbError(error);
  return { data: data ?? [] };
}

export async function setPilotRequestStatus(c: Ctx): Promise<Result> {
  admin(c);
  const id = idParam(c);
  const b = parse(z.strictObject({ status: z.enum(REQUEST_STATUSES) }), c.body);
  return { data: await rpc(c.sb, "set_pilot_request_status", { p_id: id, p_status: b.status }) };
}

export async function deletePilotRequest(c: Ctx): Promise<Result> {
  admin(c);
  return { data: await rpc(c.sb, "delete_pilot_request", { p_id: idParam(c) }) };
}
