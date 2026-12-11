import { z } from "zod";
import { ApiError, fromDbError, parse, type Ctx, type Result } from "./api";

/** Usage per office per month (BM-3, migrations 0143 and 0144). Permission is decided in the database functions. */
const KEY = z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/, "invalid");
const MONTH = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/, "invalid");
const NOT_THERE = new Set(["PGRST202", "42883", "42P01"]);

async function call(c: Ctx, fn: string, args: Record<string, unknown>): Promise<Result> {
  const { data, error } = await c.sb.rpc(fn, args);
  if (error) throw NOT_THERE.has(error.code) ? new ApiError("unavailable", "Usage is not set up on this database yet.") : fromDbError(error);
  return { data };
}

export async function statement(c: Ctx): Promise<Result> {
  const q = parse(z.object({ constituency: KEY, month: MONTH }), { constituency: c.url.searchParams.get("constituency") ?? "", month: c.url.searchParams.get("month") ?? "" });
  return call(c, "office_statement", { p_constituency: q.constituency, p_month: `${q.month}-01` });
}

export async function allUsage(c: Ctx): Promise<Result> {
  if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only.");
  const q = parse(z.object({ month: MONTH }), { month: c.url.searchParams.get("month") ?? "" });
  return call(c, "admin_office_usage", { p_month: `${q.month}-01` });
}
