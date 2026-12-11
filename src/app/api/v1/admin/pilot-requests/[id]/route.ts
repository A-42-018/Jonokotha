import { run } from "@/lib/api";
import { deletePilotRequest, setPilotRequestStatus } from "@/lib/pilot-request-service";

// POST {status}: mark a request contacted or closed. DELETE: remove it (the person asked). Administrators only; audited.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/pilot-requests/[id]">) {
  const params = await ctx.params;
  return run(req, params, { name: "POST /api/v1/admin/pilot-requests/{id}", auth: "required", limit: { user: 20, ip: 60 } }, setPilotRequestStatus);
}
export async function DELETE(req: Request, ctx: RouteContext<"/api/v1/admin/pilot-requests/[id]">) {
  const params = await ctx.params;
  return run(req, params, { name: "DELETE /api/v1/admin/pilot-requests/{id}", auth: "required", limit: { user: 20, ip: 60 } }, deletePilotRequest);
}
