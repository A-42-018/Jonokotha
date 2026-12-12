import { run } from "@/lib/api";
import { decideAiSort } from "@/lib/ai/priority-service";

// POST /api/v1/office/ai-sort/{ref}/decision {decision: accept|change|ignore, level?}: a person decides on one suggestion. Audited.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/ai-sort/[ref]/decision">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/ai-sort/{ref}/decision", auth: "required", limit: { user: 60, ip: 120 }, feature: "ai_priority_sort" }, async (c) => ({ data: await decideAiSort(c) }));
}
