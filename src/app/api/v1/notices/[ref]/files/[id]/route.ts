import { run } from "@/lib/api";
import { openNoticeFile } from "@/lib/notices-public";

// GET /api/v1/notices/{ref}/files/{id}: redirect to the official link or a 10-minute signed link.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/notices/[ref]/files/[id]">) {
  return run(req, await ctx.params, { name: "GET /api/v1/notices/{ref}/files/{id}", auth: "optional", limit: { ip: 60 }, feature: "gov_notices" }, openNoticeFile);
}
