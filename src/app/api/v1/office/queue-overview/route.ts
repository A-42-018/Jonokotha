import { run } from "@/lib/api";
import { queueOverview } from "@/lib/office-queue-service";

// GET /api/v1/office/queue-overview?constituency=: exact queue counts, reply-time timers, the satisfaction figure, the rule-based suggested level and the "again" and nudge flags. Read-only, office only.
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/office/queue-overview", auth: "required", limit: { user: 30, ip: 60 } }, queueOverview);
}
