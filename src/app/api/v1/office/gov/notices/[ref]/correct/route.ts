import { run } from "@/lib/api";
import { officeCorrect } from "@/lib/notices";

// POST {note, fields?}: a new draft that starts as a copy; publishing it marks this notice superseded. Needs the second step.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/gov/notices/[ref]/correct">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/gov/notices/{ref}/correct", auth: "required", feature: "gov_publishers", limit: { user: 10, ip: 30 } }, officeCorrect);
}
