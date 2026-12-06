import { run } from "@/lib/api";
import { triageForIssue } from "@/lib/ai/triage-service";

// GET: the two gauges (how serious, how sure) with their visible parts, for staff. Rules only, read-only: it never changes the case or its priority.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/office/issues/[ref]/triage">) {
  const params = await ctx.params;
  return run(req, params, { name: "GET /api/v1/office/issues/{ref}/triage", auth: "required", limit: { user: 120, ip: 240 } }, async (c) => ({ data: await triageForIssue(c, params.ref) }));
}
