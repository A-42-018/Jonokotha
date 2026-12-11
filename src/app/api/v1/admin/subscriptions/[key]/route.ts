import { run } from "@/lib/api";
import { removeSubscription } from "@/lib/plan-service";

// DELETE: take the plan off an office, so nothing is limited for it. Administrators only; audited.
export async function DELETE(req: Request, ctx: RouteContext<"/api/v1/admin/subscriptions/[key]">) {
  const params = await ctx.params;
  return run(req, params, { name: "DELETE /api/v1/admin/subscriptions/{key}", auth: "required", limit: { user: 20, ip: 60 } }, removeSubscription);
}
