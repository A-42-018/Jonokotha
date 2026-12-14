import { run } from "@/lib/api";
import { teamPhoto } from "@/lib/docs/service";

// GET /api/v1/docs/team/{id}/photo: a team member's photo, only while the page is open (administrators excepted).
export async function GET(req: Request, ctx: RouteContext<"/api/v1/docs/team/[id]/photo">) {
  const params = await ctx.params;
  return run(req, params, { name: "GET /api/v1/docs/team/{id}/photo", auth: "optional", limit: { ip: 240 } }, teamPhoto);
}
