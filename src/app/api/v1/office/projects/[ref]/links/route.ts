import { run } from "@/lib/api";
import { updateProjectLinks } from "@/lib/mp-works";

// POST {representative_id?, implementing_body_slug?, agency_key?, work_kind?, location_text?, lat?, lng?}: link a project to its MP, body, agency, kind and an approximate place (a key set to null clears it). Waits for the MP where approval is on. Audited.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/projects/[ref]/links">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/projects/{ref}/links", auth: "required", limit: { user: 30, ip: 60 } }, updateProjectLinks);
}
