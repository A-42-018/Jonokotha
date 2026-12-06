import { run } from "@/lib/api";
import { queueMap } from "@/lib/office-ops-service";

// GET /api/v1/office/queue-map: open cases with a position, for the office map. Read-only; row-level security limits the rows to the caller's offices.
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/office/queue-map", auth: "required", limit: { user: 60, ip: 120 } }, queueMap);
}
