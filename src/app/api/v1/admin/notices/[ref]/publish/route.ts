import { run } from "@/lib/api";
import { adminPublish } from "@/lib/notices";

// POST: publish a notice typed from a link; a DIFFERENT administrator or moderator than the typist. Needs the second step.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/notices/[ref]/publish">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/notices/{ref}/publish", auth: "required", limit: { user: 10, ip: 30 } }, adminPublish);
}
