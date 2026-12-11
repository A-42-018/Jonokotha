import { run } from "@/lib/api";
import { officeGetNotice, officeUpdateDraft } from "@/lib/notices";

// GET: the notice with its areas and files (view right). PATCH: change a draft (only the keys sent; drafting right).
export async function GET(req: Request, ctx: RouteContext<"/api/v1/office/gov/notices/[ref]">) {
  return run(req, await ctx.params, { name: "GET /api/v1/office/gov/notices/{ref}", auth: "required", feature: "gov_publishers", limit: { user: 60, ip: 120 } }, officeGetNotice);
}
export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/office/gov/notices/[ref]">) {
  return run(req, await ctx.params, { name: "PATCH /api/v1/office/gov/notices/{ref}", auth: "required", feature: "gov_publishers", limit: { user: 30, ip: 60 }, idempotency: "optional" }, officeUpdateDraft);
}
