import { run } from "@/lib/api";
import { evidenceAdd, evidenceList } from "@/lib/office-screens-service";

// GET: the office's evidence notes for a project. POST {note, url?}: MP or office manager adds one (audited). Office only: nothing here is published.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/office/projects/[ref]/evidence">) { return run(req, await ctx.params, { name: "GET /api/v1/office/projects/{ref}/evidence", auth: "required", limit: { user: 30, ip: 60 } }, evidenceList); }
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/projects/[ref]/evidence">) { return run(req, await ctx.params, { name: "POST /api/v1/office/projects/{ref}/evidence", auth: "required", limit: { user: 20, ip: 60 }, idempotency: "optional" }, evidenceAdd); }
