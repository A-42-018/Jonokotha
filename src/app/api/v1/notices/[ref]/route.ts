import { run } from "@/lib/api";
import { getPublicNotice } from "@/lib/notices-public";

// GET /api/v1/notices/{ref}: one notice with its areas and public files. Public; behind the `gov_notices` flag.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/notices/[ref]">) {
  return run(req, await ctx.params, { name: "GET /api/v1/notices/{ref}", auth: "optional", limit: { ip: 120 }, feature: "gov_notices" }, getPublicNotice);
}
