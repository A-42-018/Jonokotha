import { run } from "@/lib/api";
import { engineerAction, FEATURE } from "@/lib/work-orders";

// POST .../stage {stage, note?, scheduled_date?} | decline {reason} | submit {note}: the engineer of that order.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/engineer/work-orders/[id]/[action]">) {
  const p = await ctx.params;
  return run(req, p, { name: `POST /api/v1/engineer/work-orders/{id}/${/^(stage|decline|submit)$/.test(p.action) ? p.action : "x"}`, auth: "required", limit: { user: 30, ip: 60 }, idempotency: "optional", feature: FEATURE }, engineerAction);
}
