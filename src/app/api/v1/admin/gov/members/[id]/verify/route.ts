import { run } from "@/lib/api";
import { adminVerifyMember } from "@/lib/gov-members";

// POST {method, note}: record the out-of-band check. A different administrator than the member and the inviter (409 self_verification); ministries need a second signature. Audited.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/gov/members/[id]/verify">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/gov/members/{id}/verify", auth: "required", limit: { user: 30, ip: 60 } }, adminVerifyMember);
}
