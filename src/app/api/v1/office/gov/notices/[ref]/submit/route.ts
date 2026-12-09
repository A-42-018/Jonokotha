import { run } from "@/lib/api";
import { officeSubmit } from "@/lib/notices";

// POST: draft to submitted (editor or approver). Refused while a required field is missing.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/gov/notices/[ref]/submit">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/gov/notices/{ref}/submit", auth: "required", feature: "gov_publishers", limit: { user: 30, ip: 60 }, idempotency: "optional" }, officeSubmit);
}
