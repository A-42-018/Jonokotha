import { run } from "@/lib/api";
import { getBodyStats } from "@/lib/gov";

// GET /api/v1/gov/bodies/{slug}/stats?months=: figures of one body and everything under it, small counts hidden. Public; behind the `gov_directory` flag.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/gov/bodies/[slug]/stats">) {
  return run(req, await ctx.params, { name: "GET /api/v1/gov/bodies/{slug}/stats", auth: "optional", limit: { ip: 60 }, feature: "gov_directory" }, getBodyStats);
}
