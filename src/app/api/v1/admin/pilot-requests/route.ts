import { run } from "@/lib/api";
import { listPilotRequests } from "@/lib/pilot-request-service";

// GET: pilot requests, newest first. Administrators only; the database records every read.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/pilot-requests", auth: "required", limit: { user: 30, ip: 60 } }, listPilotRequests); }
