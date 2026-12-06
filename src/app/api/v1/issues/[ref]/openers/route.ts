import { run } from "@/lib/api";
import { issueOpeners } from "@/lib/audit/chain";

// GET /api/v1/issues/{ref}/openers: which ROLES opened the caller's own report, how often, first and last day. No names, ids or times of day.
export async function GET(req: Request, ctx: { params: Promise<{ ref: string }> }) {
  const params = await ctx.params;
  return run(req, params, { name: "GET /api/v1/issues/{ref}/openers", auth: "required", limit: { user: 30, ip: 60 } }, async (c) => ({ data: await issueOpeners(c.sb, params.ref) }));
}
