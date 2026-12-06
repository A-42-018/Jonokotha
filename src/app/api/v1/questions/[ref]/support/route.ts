import { run } from "@/lib/api";
import { setQuestionSupport } from "@/lib/question-support";

export async function POST(req: Request, ctx: RouteContext<"/api/v1/questions/[ref]/support">) {
  return run(req, await ctx.params, { name: "POST /api/v1/questions/{ref}/support", auth: "required", limit: { user: 30, ip: 90 } }, (c) => setQuestionSupport(c, true));
}
export async function DELETE(req: Request, ctx: RouteContext<"/api/v1/questions/[ref]/support">) {
  return run(req, await ctx.params, { name: "DELETE /api/v1/questions/{ref}/support", auth: "required", limit: { user: 30, ip: 90 } }, (c) => setQuestionSupport(c, false));
}
