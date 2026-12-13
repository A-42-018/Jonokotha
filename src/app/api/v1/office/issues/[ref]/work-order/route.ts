import { run } from "@/lib/api";
import { FEATURE, officeOrders, sendWork } from "@/lib/work-orders";

// GET: this report's work orders (office scope). POST {agency_id, instructions?, due_date?, public?, share_photos?}: send it to an engineer office.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/office/issues/[ref]/work-order">) {
  return run(req, await ctx.params, { name: "GET /api/v1/office/issues/{ref}/work-order", auth: "required", limit: { user: 60, ip: 90 }, feature: FEATURE }, officeOrders);
}
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/issues/[ref]/work-order">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/issues/{ref}/work-order", auth: "required", limit: { user: 20, ip: 40 }, idempotency: "optional", feature: FEATURE }, sendWork);
}
