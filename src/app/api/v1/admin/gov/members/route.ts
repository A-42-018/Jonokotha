import { run } from "@/lib/api";
import { adminInviteMember, adminListMembers } from "@/lib/gov-members";

// GET ?body=: members and pending invitations. POST {body, email, role, exception_reason?}: invite (administrators only; the token is shown once). Audited.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/gov/members", auth: "required", limit: { user: 60, ip: 120 } }, adminListMembers); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/gov/members", auth: "required", limit: { user: 10, ip: 30 }, idempotency: "optional" }, adminInviteMember); }
