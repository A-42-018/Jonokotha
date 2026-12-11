import { run } from "@/lib/api";
import { getBody } from "@/lib/gov";

// GET /api/v1/gov/bodies/{slug}: one verified body with its children, office holders and agencies. Public; behind the `gov_directory` flag.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/gov/bodies/[slug]">) {
  return run(req, await ctx.params, { name: "GET /api/v1/gov/bodies/{slug}", auth: "optional", limit: { ip: 120 }, feature: "gov_directory" }, getBody);
}
