import { run } from "@/lib/api";
import { staffSetRole } from "@/lib/office-screens-service";

// POST {role, reason}: change one member's office role. Never your own; a manager only between case officer and agency liaison; an administrator for the rest. Audited with the reason.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/staff/[id]/role">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/staff/{id}/role", auth: "required", limit: { user: 10, ip: 30 }, idempotency: "optional" }, staffSetRole);
}
