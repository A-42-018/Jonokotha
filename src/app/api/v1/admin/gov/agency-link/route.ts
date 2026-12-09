import { run } from "@/lib/api";
import { adminLinkAgency } from "@/lib/gov";

// POST {agency: <agency key>, body_slug: <slug> | null}: name the body an agency belongs to. Audited.
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/gov/agency-link", auth: "required", limit: { user: 30, ip: 60 } }, adminLinkAgency); }
