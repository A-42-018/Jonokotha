import { run } from "@/lib/api";
import { FEATURE, workProgress } from "@/lib/work-orders";

// GET: dated work history of a report (public reports for anyone; a private one for its reporter). Never names a person.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/issues/[ref]/progress">) {
  return run(req, await ctx.params, { name: "GET /api/v1/issues/{ref}/progress", auth: "optional", limit: { ip: 60 }, feature: FEATURE }, workProgress);
}
