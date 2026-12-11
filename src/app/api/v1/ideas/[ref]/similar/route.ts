import { ApiError, run } from "@/lib/api";
import { similarForDraft, similarIdeas } from "@/lib/ideas-questions";

// GET /ideas/{ref}/similar: look-alike ideas in the same area.
// POST /ideas/new/similar with a JSON body {constituency, text} checks a draft before posting. The text travels in the body, never in the URL (URLs reach logs).
export async function GET(req: Request, ctx: RouteContext<"/api/v1/ideas/[ref]/similar">) {
  const params = await ctx.params;
  return run(req, params, { name: "GET /api/v1/ideas/{ref}/similar", auth: "optional", limit: { ip: 60 } }, (c) => {
    if (params.ref === "new") throw new ApiError("not_found", "Use POST with a body to check a draft.");
    return similarIdeas(c);
  });
}

export async function POST(req: Request, ctx: RouteContext<"/api/v1/ideas/[ref]/similar">) {
  const params = await ctx.params;
  return run(req, params, { name: "POST /api/v1/ideas/{ref}/similar", auth: "optional", limit: { ip: 60 } }, (c) => {
    if (params.ref !== "new") throw new ApiError("not_found", "Only /ideas/new/similar accepts POST.");
    return similarForDraft(c);
  });
}
