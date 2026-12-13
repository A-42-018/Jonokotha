import { run } from "@/lib/api";
import { FEATURE, officeQueue } from "@/lib/work-orders";

// GET ?stage=done: work orders in the caller's areas, by default those waiting for the office's check.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/work-orders", auth: "required", limit: { user: 30, ip: 60 }, feature: FEATURE }, officeQueue); }
