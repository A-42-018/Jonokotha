import { run } from "@/lib/api";
import { adminUnhide } from "@/lib/notices";

// POST {reason}: bring a hidden notice back. Administrators only.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/notices/[ref]/unhide">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/notices/{ref}/unhide", auth: "required", limit: { user: 10, ip: 30 } }, adminUnhide);
}
