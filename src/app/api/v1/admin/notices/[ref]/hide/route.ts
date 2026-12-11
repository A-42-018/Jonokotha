import { run } from "@/lib/api";
import { adminHide } from "@/lib/notices";

// POST {reason}: hide a published or withdrawn notice (legal or moderation reason). Administrators and moderators.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/notices/[ref]/hide">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/notices/{ref}/hide", auth: "required", limit: { user: 10, ip: 30 } }, adminHide);
}
