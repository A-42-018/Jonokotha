import { run } from "@/lib/api";
import { similarNearby } from "@/lib/report-help";

// GET ?lat=&lng=&category=: open public reports of the same type about 1 km away (title, area, "me too" count). No private reports, no coordinates.
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/report-help/similar", auth: "optional", limit: { ip: 60 } }, async (c) => ({ data: await similarNearby(c.sb, Object.fromEntries(c.url.searchParams)) }));
}
