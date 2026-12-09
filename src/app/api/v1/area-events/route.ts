import { run } from "@/lib/api";
import { listAreaEvents } from "@/lib/mp-works";

// GET ?constituency=&kind=&from=&to=&project=&limit=: published area events (cancelled ones keep their public reason), soonest first. Behind the server flag area_events.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/area-events", auth: "optional", limit: { ip: 120 }, feature: "area_events" }, listAreaEvents); }
