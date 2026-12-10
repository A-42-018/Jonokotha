import { run } from "@/lib/api";
import { adminAiDraft } from "@/lib/notices";

// POST: read the official page of a collected item and store an AI draft for the reviewer (NT-C2). Nothing is published; behind the flag notice_ai_drafts.
export const maxDuration = 60;
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/notices/[ref]/ai-draft">) {
  return run(req, await ctx.params, { name: "POST /api/v1/admin/notices/{ref}/ai-draft", auth: "required", limit: { user: 10, ip: 20 }, feature: "notice_ai_drafts" }, adminAiDraft);
}
