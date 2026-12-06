import { run } from "@/lib/api";
import { enforcementStatus, setEnforcement } from "@/lib/mfa-service";

// GET: is two-step sign-in enforced for powerful roles, and counts that show whether turning it on is safe. POST {enabled, reason}: the switch. Admin only, audited.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/mfa", auth: "required", limit: { user: 30, ip: 60 } }, enforcementStatus); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/mfa", auth: "required", limit: { user: 10, ip: 30 } }, setEnforcement); }
