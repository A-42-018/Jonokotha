import { run } from "@/lib/api";
import { officeReturn } from "@/lib/notices";

// POST {note}: an approver sends a submitted notice back to draft.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/gov/notices/[ref]/return">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/gov/notices/{ref}/return", auth: "required", feature: "gov_publishers", limit: { user: 30, ip: 60 }, idempotency: "optional" }, officeReturn);
}
