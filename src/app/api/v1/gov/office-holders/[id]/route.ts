import { run } from "@/lib/api";
import { getOfficeHolder } from "@/lib/gov";

// GET /api/v1/gov/office-holders/{id}. Public; behind the `gov_directory` flag.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/gov/office-holders/[id]">) {
  return run(req, await ctx.params, { name: "GET /api/v1/gov/office-holders/{id}", auth: "optional", limit: { ip: 120 }, feature: "gov_directory" }, getOfficeHolder);
}
