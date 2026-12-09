import { run } from "@/lib/api";
import { areaBoard } from "@/lib/notices-public";

// GET /api/v1/board/{constituency}?kinds=&national=: the notice board of one area. Public; behind the `gov_notices` flag.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/board/[constituency]">) {
  return run(req, await ctx.params, { name: "GET /api/v1/board/{constituency}", auth: "optional", limit: { ip: 120 }, feature: "gov_notices" }, areaBoard);
}
