import { run } from "@/lib/api";
import { sectionAction, sectionHistory } from "@/lib/docs/service";

// One section of the live docs: its published versions (GET); save, publish, discard, unpublish or restore (POST).
export async function GET(req: Request, ctx: RouteContext<"/api/v1/admin/docs/sections/[key]">) {
  const params = await ctx.params;
  return run(req, params, { name: "GET /api/v1/admin/docs/sections/{key}", auth: "required", limit: { user: 120 } }, sectionHistory);
}
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/docs/sections/[key]">) {
  const params = await ctx.params;
  // 20,000 characters of Bangla are about 60 KB before JSON escaping.
  return run(req, params, { name: "POST /api/v1/admin/docs/sections/{key}", auth: "required", limit: { user: 60 }, maxBytes: 128 * 1024 }, sectionAction);
}
