import { run } from "@/lib/api";
import { photoMatches } from "@/lib/office-ops-service";

// GET: references of other reports that hold a photo with the same content hash, for staff. A hint only: read-only, never changes or merges a case.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/office/issues/[ref]/photo-matches">) {
  const params = await ctx.params;
  return run(req, params, { name: "GET /api/v1/office/issues/{ref}/photo-matches", auth: "required", limit: { user: 120, ip: 240 } }, photoMatches);
}
