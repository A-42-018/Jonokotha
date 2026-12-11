import { run } from "@/lib/api";
import { adminListDomains, adminSetDomain } from "@/lib/notices";

// GET: the allowlist of official domain suffixes. POST {suffix, reason, active?}: add an exception (a reason is always recorded) or switch one off; administrators only.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/notice-domains", auth: "required", limit: { user: 60, ip: 120 } }, adminListDomains); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/notice-domains", auth: "required", limit: { user: 10, ip: 30 } }, adminSetDomain); }
