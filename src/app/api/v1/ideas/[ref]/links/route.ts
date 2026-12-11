import { run } from "@/lib/api";
import { publicIdeaLinks } from "@/lib/idea-links";

// GET: the consultations, polls and budget options an office linked to this idea (only public ones, in the idea's own area).
export async function GET(req: Request, ctx: RouteContext<"/api/v1/ideas/[ref]/links">) {
  return run(req, await ctx.params, { name: "GET /api/v1/ideas/{ref}/links", auth: "optional", limit: { ip: 120 } }, publicIdeaLinks);
}
