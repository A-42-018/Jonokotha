import { run } from "@/lib/api";
import { adminGetNotice, adminUpdateDraft } from "@/lib/notices";

// GET: the notice with areas, files and likely duplicates. PATCH: change a draft the administrator typed from a link.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/admin/notices/[ref]">) {
  return run(req, await ctx.params, { name: "GET /api/v1/admin/notices/{ref}", auth: "required", limit: { user: 60, ip: 120 } }, adminGetNotice);
}
export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/admin/notices/[ref]">) {
  return run(req, await ctx.params, { name: "PATCH /api/v1/admin/notices/{ref}", auth: "required", limit: { user: 30, ip: 60 }, idempotency: "optional" }, adminUpdateDraft);
}
