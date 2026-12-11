import { run } from "@/lib/api";
import { listPublicNotices } from "@/lib/notices-public";

// GET /api/v1/notices?kind=&body=&constituency=&q=&open=&scope=: published and withdrawn notices. Public; behind the `gov_notices` flag.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/notices", auth: "optional", limit: { ip: 120 }, feature: "gov_notices" }, listPublicNotices); }
