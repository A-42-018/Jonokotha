import { run } from "@/lib/api";
import { areaConstituencies } from "@/lib/hierarchy";

// GET /api/v1/areas/{id}/constituencies: every constituency one area can belong to, in the /representatives/lookup shape. Public, cached for a day.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/areas/[id]/constituencies">) {
  return run(req, await ctx.params, { name: "GET /api/v1/areas/{id}/constituencies", auth: "optional", limit: { ip: 120 } }, areaConstituencies);
}
