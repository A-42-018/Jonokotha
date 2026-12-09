import { run } from "@/lib/api";
import { adminFromLink } from "@/lib/notices";

// POST {issuer, source_url, fields?, areas?}: an administrator types a notice from an official page that cannot be collected; a different person publishes it. Audited.
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/notices/from-link", auth: "required", limit: { user: 30, ip: 60 }, idempotency: "optional" }, adminFromLink); }
