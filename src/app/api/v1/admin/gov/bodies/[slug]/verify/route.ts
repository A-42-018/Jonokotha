import { run } from "@/lib/api";
import { adminVerifyBody } from "@/lib/gov";

// POST {decision: verify | reject | deactivate | reactivate, note?}: a different person than the creator verifies (422/409 self_verification otherwise). Audited.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/gov/bodies/[slug]/verify">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/gov/bodies/{slug}/verify", auth: "required", limit: { user: 60, ip: 120 } }, adminVerifyBody);
}
