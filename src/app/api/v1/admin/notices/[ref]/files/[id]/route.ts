import { run } from "@/lib/api";
import { adminRemoveFile } from "@/lib/notices";

// DELETE: remove an attachment.
export async function DELETE(req: Request, ctx: RouteContext<"/api/v1/admin/notices/[ref]/files/[id]">) {
  return run(req, await ctx.params, { name: "DELETE /api/v1/admin/notices/{ref}/files/{id}", auth: "required", limit: { user: 30, ip: 60 }, idempotency: "optional" }, adminRemoveFile);
}
