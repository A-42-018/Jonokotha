import { run } from "@/lib/api";
import { listEngineerOffices, setEngineerOffice } from "@/lib/engineer-offices";

// GET: every agency with its engineer accounts and waiting invitations, the areas, and whether work orders are switched on.
// POST {key, executes_work}: mark or unmark an agency as an engineer office. Both administrator only and audited.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/engineer-offices", auth: "required", limit: { user: 30, ip: 60 } }, listEngineerOffices); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/engineer-offices", auth: "required", limit: { user: 20, ip: 60 } }, setEngineerOffice); }
