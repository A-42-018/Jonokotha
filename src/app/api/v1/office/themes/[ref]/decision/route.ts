import { run } from "@/lib/api";
import { decideTheme } from "@/lib/themes/service";

export async function POST(req: Request, ctx: { params: Promise<{ ref: string }> }) { return run(req, await ctx.params, { name: "POST /api/v1/office/themes/{ref}/decision", auth: "required", limit: { user: 30, ip: 60 } }, decideTheme); }
