import { run } from "@/lib/api";
import { engineerRemovePhoto, FEATURE } from "@/lib/work-orders";

// DELETE: remove a work photo added by mistake, before the work is submitted.
export async function DELETE(req: Request, ctx: RouteContext<"/api/v1/engineer/work-orders/[id]/photos/[photo]">) {
  return run(req, await ctx.params, { name: "DELETE /api/v1/engineer/work-orders/{id}/photos/{photo}", auth: "required", limit: { user: 20, ip: 40 }, feature: FEATURE }, engineerRemovePhoto);
}
