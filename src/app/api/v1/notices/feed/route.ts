import { run } from "@/lib/api";
import { noticeFeedXml } from "@/lib/notices-public";

// GET /api/v1/notices/feed?format=atom|rss: the latest notices for feed readers.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/notices/feed", auth: "optional", limit: { ip: 120 }, feature: "gov_notices" }, noticeFeedXml); }
