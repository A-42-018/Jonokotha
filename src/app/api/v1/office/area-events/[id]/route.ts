import { run } from "@/lib/api";
import { officeEditEvent, officeEventStatus } from "@/lib/mp-works";

// PATCH: change an event (a draft can be published here; a published event in an approval area waits for the MP). POST {status: cancelled | draft, reason?}: cancel with a public reason, or withdraw a waiting one. Audited.
export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/office/area-events/[id]">) {
  return run(req, await ctx.params, { name: "PATCH /api/v1/office/area-events/{id}", auth: "required", limit: { user: 30, ip: 60 }, feature: "area_events" }, officeEditEvent);
}
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/area-events/[id]">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/area-events/{id}", auth: "required", limit: { user: 30, ip: 60 }, feature: "area_events" }, officeEventStatus);
}
