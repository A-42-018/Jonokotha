import { run } from "@/lib/api";
import { adminReview } from "@/lib/notices";

// POST {decision: approve|reject|duplicate, note?, duplicate_of?, changes?}: review a collected item. Approving needs the second step; nothing collected is public before it.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/notices/[ref]/review">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/notices/{ref}/review", auth: "required", limit: { user: 10, ip: 30 } }, adminReview);
}
