import { run } from "@/lib/api";
import { engineerOrders, FEATURE } from "@/lib/work-orders";

// GET: the work orders of the caller's engineer office, in the caller's areas. No reporter, no internal notes.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/engineer/work-orders", auth: "required", limit: { user: 60, ip: 90 }, feature: FEATURE }, engineerOrders); }
