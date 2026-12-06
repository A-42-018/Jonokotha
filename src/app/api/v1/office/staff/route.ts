import { run } from "@/lib/api";
import { staffList } from "@/lib/office-screens-service";

// GET ?constituency=: the members of one office (name, office role, status; never an e-mail address). Manager, MP and administrator.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/staff", auth: "required", limit: { user: 30, ip: 60 } }, staffList); }
