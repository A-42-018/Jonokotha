import { z } from "zod";
import { ApiError, fromDbError, parse, type Ctx, type Result } from "./api";
import { SUB_STATUSES } from "./plan-api";
import { ADDON_FEATURES, PLAN_KEYS } from "./plans";

/** Plans and subscriptions (BM-2, migrations 0140 to 0142). Permission is decided in the database functions; `admin()` only gives a clear 403 early. */
const KEY = z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/, "invalid");
const NOT_THERE = new Set(["PGRST202", "42883", "42P01"]);
const admin = (c: Ctx) => { if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only."); };

async function call(c: Ctx, fn: string, args: Record<string, unknown> = {}): Promise<Result> {
  const { data, error } = await c.sb.rpc(fn, args);
  if (error) throw NOT_THERE.has(error.code) ? new ApiError("unavailable", "Plans are not set up on this database yet.") : fromDbError(error);
  return { data };
}

export async function myPlan(c: Ctx): Promise<Result> {
  const q = parse(z.object({ constituency: KEY }), { constituency: c.url.searchParams.get("constituency") ?? "" });
  return call(c, "my_office_plan", { p_constituency: q.constituency });
}

export async function listSubscriptions(c: Ctx): Promise<Result> {
  admin(c);
  return call(c, "list_office_subscriptions");
}

const Subscription = z.strictObject({
  constituency: KEY, plan: z.enum(PLAN_KEYS), status: z.enum(SUB_STATUSES), starts_on: z.iso.date(), ends_on: z.iso.date().optional(),
  price_bdt: z.number().int().min(0).max(10_000_000), addons: z.array(z.enum(ADDON_FEATURES)).max(ADDON_FEATURES.length).default([]), note: z.string().trim().max(500).optional(),
}).refine((s) => !s.ends_on || s.ends_on >= s.starts_on, { path: ["ends_on"], message: "before_start" });

export async function setSubscription(c: Ctx): Promise<Result> {
  admin(c);
  const b = parse(Subscription, c.body);
  return call(c, "set_office_subscription", { p_constituency: b.constituency, p_plan: b.plan, p_status: b.status, p_starts: b.starts_on, p_ends: b.ends_on ?? null, p_price: b.price_bdt, p_addons: b.addons, p_note: b.note ?? null });
}

export async function removeSubscription(c: Ctx): Promise<Result> {
  admin(c);
  const key = KEY.safeParse(c.params.key);
  if (!key.success) throw new ApiError("not_found", "Not found.");
  return call(c, "remove_office_subscription", { p_constituency: key.data });
}
