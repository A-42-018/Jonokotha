import { run } from "@/lib/api";
import { getMpWorks } from "@/lib/mp-works";

// GET: the works of one verified MP (ongoing, upcoming, recently completed, delayed steps, upcoming events, commitments due). Public, cached for minutes; behind the server flag mp_works.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/representatives/[id]/works">) {
  return run(req, await ctx.params, { name: "GET /api/v1/representatives/{id}/works", auth: "optional", limit: { ip: 120 }, feature: "mp_works" }, getMpWorks);
}
