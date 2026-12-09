import { run } from "@/lib/api";
import { officePublish } from "@/lib/notices";

// POST: an approver who did not write it (or any approver where the body may self-publish). Needs the second step (aal2) while gov_publish_requires_mfa is true. 10 per minute.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/gov/notices/[ref]/publish">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/gov/notices/{ref}/publish", auth: "required", feature: "gov_publishers", limit: { user: 10, ip: 30 } }, officePublish);
}
