import { run } from "@/lib/api";
import { adminListBodies, adminSaveBody } from "@/lib/gov";

// GET: every body (administrators and moderators). POST: create or edit one body; it stays a draft until a different person verifies it. Audited.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/gov/bodies", auth: "required", limit: { user: 60, ip: 120 } }, adminListBodies); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/gov/bodies", auth: "required", limit: { user: 30, ip: 60 }, idempotency: "optional" }, adminSaveBody); }
