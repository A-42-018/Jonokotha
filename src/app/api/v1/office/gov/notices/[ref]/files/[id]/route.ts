import { run } from "@/lib/api";
import { officeRemoveFile } from "@/lib/notices";

// DELETE: remove an attachment from a draft.
export async function DELETE(req: Request, ctx: RouteContext<"/api/v1/office/gov/notices/[ref]/files/[id]">) {
  return run(req, await ctx.params, { name: "DELETE /api/v1/office/gov/notices/{ref}/files/{id}", auth: "required", feature: "gov_publishers", limit: { user: 30, ip: 60 }, idempotency: "optional" }, officeRemoveFile);
}
