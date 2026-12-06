import { run } from "@/lib/api";
import { addStep, listSteps } from "@/lib/office-ops-service";

// GET the step checklist of one case; POST adds a step. Office only. A step never changes the case status.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/office/issues/[ref]/steps">) {
  const params = await ctx.params;
  return run(req, params, { name: "GET /api/v1/office/issues/{ref}/steps", auth: "required", limit: { user: 120, ip: 240 } }, listSteps);
}
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/issues/[ref]/steps">) {
  const params = await ctx.params;
  return run(req, params, { name: "POST /api/v1/office/issues/{ref}/steps", auth: "required", limit: { user: 60, ip: 120 }, idempotency: "optional" }, addStep);
}
