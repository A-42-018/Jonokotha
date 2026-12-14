import { run } from "@/lib/api";
import { memberAction } from "@/lib/docs/service";

// Delete or move a team member, or remove their photo.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/docs/team/[id]">) {
  const params = await ctx.params;
  return run(req, params, { name: "POST /api/v1/admin/docs/team/{id}", auth: "required", limit: { user: 60 } }, memberAction);
}
