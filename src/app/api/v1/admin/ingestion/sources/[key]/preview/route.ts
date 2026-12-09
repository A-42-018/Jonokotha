import { run } from "@/lib/api";
import { previewIngestionSource } from "@/lib/notice-sources";

// POST: fetch a collector source once (robots.txt and rate limits obeyed) and show what its parser reads. Administrators only. Nothing is staged or stored.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/ingestion/sources/[key]/preview">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/ingestion/sources/[key]/preview", auth: "required", limit: { user: 3, ip: 10 } }, previewIngestionSource);
}
