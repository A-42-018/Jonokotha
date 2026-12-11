import { run } from "@/lib/api";
import { myNoticeFeed } from "@/lib/notices-public";

// GET /api/v1/me/notice-feed: notices from the bodies, kinds and areas the signed-in person follows.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/me/notice-feed", auth: "required", limit: { user: 60, ip: 120 }, feature: "gov_notices" }, myNoticeFeed); }
