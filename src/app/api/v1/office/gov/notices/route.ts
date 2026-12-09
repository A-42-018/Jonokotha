import { run } from "@/lib/api";
import { officeListNotices, officeCreateDraft } from "@/lib/notices";

// GET ?body=&status=&kind=&after=: the notices of the caller's bodies and the allowlisted link suffixes. POST {body, ...fields, areas?}: a new draft (drafting right of the body; audited).
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/gov/notices", auth: "required", feature: "gov_publishers", limit: { user: 60, ip: 120 } }, officeListNotices); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/office/gov/notices", auth: "required", feature: "gov_publishers", limit: { user: 30, ip: 60 }, idempotency: "optional" }, officeCreateDraft); }
