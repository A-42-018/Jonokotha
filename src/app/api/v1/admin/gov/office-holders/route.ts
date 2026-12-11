import { run } from "@/lib/api";
import { adminListHolders, adminSaveHolder } from "@/lib/gov";

// GET: every office holder (administrators and moderators). POST: create or edit one holder, one source link per person; there is no bulk import of people. Audited.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/gov/office-holders", auth: "required", limit: { user: 60, ip: 120 } }, adminListHolders); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/gov/office-holders", auth: "required", limit: { user: 30, ip: 60 }, idempotency: "optional" }, adminSaveHolder); }
