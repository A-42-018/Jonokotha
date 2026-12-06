import { run } from "@/lib/api";
import { createRecoveryCodes, recoveryStatus } from "@/lib/mfa-service";

// GET: how many unused recovery codes I have. POST: make a new set (two-step session needed); the plain codes are shown once.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/mfa/recovery-codes", auth: "required", limit: { user: 30, ip: 60 } }, recoveryStatus); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/mfa/recovery-codes", auth: "required", limit: { user: 5, ip: 20 } }, createRecoveryCodes); }
