import { run } from "@/lib/api";
import { areaEventsIcs } from "@/lib/mp-works";

// GET: the same events as an iCalendar file (text/calendar). Same filters, same flag.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/area-events/ics", auth: "optional", limit: { ip: 60 }, feature: "area_events" }, areaEventsIcs); }
