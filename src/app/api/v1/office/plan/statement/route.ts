import { run } from "@/lib/api";
import { statement } from "@/lib/usage-service";

// GET ?constituency=&month=YYYY-MM: the caller's own office statement. The database refuses any other office.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/plan/statement", auth: "required", limit: { user: 60, ip: 120 } }, statement); }
