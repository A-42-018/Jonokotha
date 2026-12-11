import { run } from "@/lib/api";
import { govMe } from "@/lib/gov-members";

// GET: the caller's publisher memberships (pending ones too) and whether the session has the second step. Reading this never needs the second step.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/gov/me", auth: "required", limit: { user: 60, ip: 120 } }, govMe); }
