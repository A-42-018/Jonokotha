import { run } from "@/lib/api";
import { officeWithdraw } from "@/lib/notices";

// POST {reason}: published to withdrawn; the page stays as a tombstone with the public reason. Needs the second step.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/gov/notices/[ref]/withdraw">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/gov/notices/{ref}/withdraw", auth: "required", feature: "gov_publishers", limit: { user: 10, ip: 30 } }, officeWithdraw);
}
