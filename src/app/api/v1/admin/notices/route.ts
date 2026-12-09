import { run } from "@/lib/api";
import { adminListNotices } from "@/lib/notices";

// GET ?status=&origin=&kind=&body=&after=: the review queue (collected by default) and every other state; administrators and moderators.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/notices", auth: "required", limit: { user: 60, ip: 120 } }, adminListNotices); }
