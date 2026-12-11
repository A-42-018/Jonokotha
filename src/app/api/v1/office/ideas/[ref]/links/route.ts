import { run } from "@/lib/api";
import { officeChangeIdeaLink, officeIdeaLinks } from "@/lib/idea-links";

// GET: what an office can link to this idea, and what is linked. POST {action: add | remove, kind, target_ref, option_position?, note?}: change a link. Audited.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/office/ideas/[ref]/links">) {
  return run(req, await ctx.params, { name: "GET /api/v1/office/ideas/{ref}/links", auth: "required", limit: { user: 60, ip: 120 } }, officeIdeaLinks);
}
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/ideas/[ref]/links">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/ideas/{ref}/links", auth: "required", limit: { user: 30, ip: 60 }, idempotency: "optional" }, officeChangeIdeaLink);
}
