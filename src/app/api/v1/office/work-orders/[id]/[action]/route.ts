import { run } from "@/lib/api";
import { checkWork, FEATURE } from "@/lib/work-orders";

// POST .../verify {note, photo_ids[]} | return {reason}: the office checks the finished work.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/work-orders/[id]/[action]">) {
  const p = await ctx.params;
  return run(req, p, { name: `POST /api/v1/office/work-orders/{id}/${/^(verify|return)$/.test(p.action) ? p.action : "x"}`, auth: "required", limit: { user: 30, ip: 60 }, idempotency: "optional", feature: FEATURE }, checkWork);
}
