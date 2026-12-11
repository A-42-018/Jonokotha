import { run } from "@/lib/api";
import { bodyFeed } from "@/lib/notices-public";

// GET /api/v1/gov/bodies/{slug}/feed?format=json|atom|rss&descendants=: the notices of one body.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/gov/bodies/[slug]/feed">) {
  return run(req, await ctx.params, { name: "GET /api/v1/gov/bodies/{slug}/feed", auth: "optional", limit: { ip: 120 }, feature: "gov_notices" }, bodyFeed);
}
