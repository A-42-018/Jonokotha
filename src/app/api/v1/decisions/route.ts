import { run } from "@/lib/api";
import { listDecisionLog } from "@/lib/decision-log";

export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/decisions", auth: "optional", limit: { ip: 120 } }, listDecisionLog); }
