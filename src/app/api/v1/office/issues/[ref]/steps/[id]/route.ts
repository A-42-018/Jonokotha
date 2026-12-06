import { run } from "@/lib/api";
import { removeStep, setStep } from "@/lib/office-ops-service";

// POST {done, note?} ticks or unticks a step; DELETE removes a step that is not ticked. Both are audited by the database.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/issues/[ref]/steps/[id]">) {
  const params = await ctx.params;
  return run(req, params, { name: "POST /api/v1/office/issues/{ref}/steps/{id}", auth: "required", limit: { user: 60, ip: 120 }, idempotency: "optional" }, setStep);
}
export async function DELETE(req: Request, ctx: RouteContext<"/api/v1/office/issues/[ref]/steps/[id]">) {
  const params = await ctx.params;
  return run(req, params, { name: "DELETE /api/v1/office/issues/{ref}/steps/{id}", auth: "required", limit: { user: 60, ip: 120 } }, removeStep);
}
