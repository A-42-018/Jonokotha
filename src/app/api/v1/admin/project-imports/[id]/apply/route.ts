import { run } from "@/lib/api";
import { applyProjectImport } from "@/lib/project-imports";

export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/project-imports/[id]/apply">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/project-imports/{id}/apply", auth: "required", limit: { user: 20, ip: 60 } }, applyProjectImport);
}
