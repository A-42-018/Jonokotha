import { run } from "@/lib/api";
import { adminWithdraw } from "@/lib/notices";

// POST {reason}: withdraw a notice that no body's account wrote (collected or typed from a link).
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/notices/[ref]/withdraw">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/notices/{ref}/withdraw", auth: "required", limit: { user: 10, ip: 30 } }, adminWithdraw);
}
