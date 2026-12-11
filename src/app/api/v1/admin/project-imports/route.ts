import { run } from "@/lib/api";
import { listProjectImports } from "@/lib/project-imports";

export async function GET(req: Request, ctx: RouteContext<"/api/v1/admin/project-imports">) {
  return run(req, await ctx.params, { name: "GET /api/v1/admin/project-imports", auth: "required", limit: { user: 60, ip: 120 } }, listProjectImports);
}
