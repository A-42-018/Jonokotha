import { run } from "@/lib/api";
import { getMyAnswerCheck, setAnswerCheck } from "@/lib/answer-check";

export async function GET(req: Request, ctx: RouteContext<"/api/v1/questions/[ref]/answer-check">) {
  return run(req, await ctx.params, { name: "GET /api/v1/questions/{ref}/answer-check", auth: "required", limit: { user: 60, ip: 120 } }, getMyAnswerCheck);
}
export async function POST(req: Request, ctx: RouteContext<"/api/v1/questions/[ref]/answer-check">) {
  return run(req, await ctx.params, { name: "POST /api/v1/questions/{ref}/answer-check", auth: "required", limit: { user: 20, ip: 60 } }, setAnswerCheck);
}
