import { run } from "@/lib/api";
import { queueFlags } from "@/lib/office-ops-service";

// GET /api/v1/office/queue-flags?constituency=: "reported again after repair" hints and the nudge ladder. Read-only: nothing is sent and no status changes.
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/office/queue-flags", auth: "required", limit: { user: 30, ip: 60 } }, queueFlags);
}
