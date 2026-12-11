import { run } from "@/lib/api";
import { adminSetMemberStatus } from "@/lib/gov-members";

// POST {status: active | suspended | removed, reason}: suspend, reinstate (by a different administrator than the one who suspended) or remove. Audited.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/gov/members/[id]/status">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/gov/members/{id}/status", auth: "required", limit: { user: 30, ip: 60 } }, adminSetMemberStatus);
}
