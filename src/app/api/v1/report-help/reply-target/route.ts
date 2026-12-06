import { run } from "@/lib/api";
import { replyTarget } from "@/lib/report-help";

// GET ?constituency=&category=: the office's configured reply target in hours, or { target: null } when none is set. A goal, never a promise.
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/report-help/reply-target", auth: "optional", limit: { ip: 60 } }, async (c) => ({ data: await replyTarget(c.sb, Object.fromEntries(c.url.searchParams)) }));
}
