import { run } from "@/lib/api";
import { allUsage } from "@/lib/usage-service";

// GET ?month=YYYY-MM: usage, cost and plan of every office. Administrators only.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/usage", auth: "required", limit: { user: 30, ip: 60 } }, allUsage); }
