import { run } from "@/lib/api";
import { officeGetOutcome, officeSaveOutcome } from "@/lib/event-outcomes";

// GET: the saved outcome of a meeting. POST {decided, follow_up?, publish?} or {withdraw: true}: write, publish or take back what was decided. Audited.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/office/area-events/[id]/outcome">) {
  return run(req, await ctx.params, { name: "GET /api/v1/office/area-events/{id}/outcome", auth: "required", limit: { user: 60, ip: 120 }, feature: "area_events" }, officeGetOutcome);
}
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/area-events/[id]/outcome">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/area-events/{id}/outcome", auth: "required", limit: { user: 30, ip: 60 }, feature: "area_events", idempotency: "optional" }, officeSaveOutcome);
}
