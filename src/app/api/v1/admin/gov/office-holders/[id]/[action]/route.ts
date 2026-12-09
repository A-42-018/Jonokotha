import { run } from "@/lib/api";
import { adminHolderAction } from "@/lib/gov";

// POST .../publish (a different person than the creator; 409 self_review otherwise), .../end {term_end, note?}, .../withdraw {reason}. Audited.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/gov/office-holders/[id]/[action]">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/gov/office-holders/{id}/{action}", auth: "required", limit: { user: 30, ip: 60 } }, adminHolderAction);
}
