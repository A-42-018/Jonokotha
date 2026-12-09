import { run } from "@/lib/api";
import { officeCreateEvent, officeListEvents } from "@/lib/mp-works";

// GET ?constituency=&status=: the office's events, every status. POST: a new event (publish: true publishes it, or sends it to the MP where approval is on). Audited.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/area-events", auth: "required", limit: { user: 60, ip: 120 }, feature: "area_events" }, officeListEvents); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/office/area-events", auth: "required", limit: { user: 20, ip: 60 }, idempotency: "optional", feature: "area_events" }, officeCreateEvent); }
