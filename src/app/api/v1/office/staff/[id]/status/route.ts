import { run } from "@/lib/api";
import { staffSetStatus } from "@/lib/office-screens-service";

// POST {status: active|suspended, reason}: suspend or reactivate one member. Never your own; the last manager cannot be suspended. Audited with the reason.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/staff/[id]/status">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/staff/{id}/status", auth: "required", limit: { user: 10, ip: 30 }, idempotency: "optional" }, staffSetStatus);
}
