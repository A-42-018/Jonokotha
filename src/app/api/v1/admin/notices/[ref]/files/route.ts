import { run } from "@/lib/api";
import { adminAddFile } from "@/lib/notices";

// POST: multipart "file" or JSON {url, title?} for a collected item or a notice typed from a link.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/notices/[ref]/files">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/notices/{ref}/files", auth: "required", limit: { user: 20, ip: 40 }, rawBody: true, maxBytes: 11_000_000 }, adminAddFile);
}
