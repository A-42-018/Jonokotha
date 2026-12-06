import { run } from "@/lib/api";
import { auditLog } from "@/lib/office-screens-service";

// GET ?constituency=&before=&limit=: the audit trail of one office (its members' actions and actions on its cases). Manager, MP and administrator. No before/after values. Reading it is recorded.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/audit-log", auth: "required", limit: { user: 20, ip: 60 } }, auditLog); }
