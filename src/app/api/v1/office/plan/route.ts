import { run } from "@/lib/api";
import { myPlan } from "@/lib/plan-service";

// GET ?constituency=: the caller's own office plan. The database refuses any other office.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/plan", auth: "required", limit: { user: 60, ip: 120 } }, myPlan); }
