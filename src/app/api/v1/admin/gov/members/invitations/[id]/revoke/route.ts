import { run } from "@/lib/api";
import { adminRevokeInvitation } from "@/lib/gov-members";

// POST: revoke a pending publisher invitation. Audited.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/gov/members/invitations/[id]/revoke">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/gov/members/invitations/{id}/revoke", auth: "required", limit: { user: 30, ip: 60 } }, adminRevokeInvitation);
}
