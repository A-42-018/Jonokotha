import { run } from "@/lib/api";
import { adminSetSelfPublish } from "@/lib/gov-members";

// POST {value, reason?}: let a body publish without a second approver. Needs a reason and a different administrator than the creator of the body entry. Audited.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/gov/bodies/[slug]/self-publish">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/gov/bodies/{slug}/self-publish", auth: "required", limit: { user: 20, ip: 60 } }, adminSetSelfPublish);
}
