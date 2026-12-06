import { run } from "@/lib/api";
import { approvalState } from "@/lib/office-screens-service";

// GET ?constituency=: is "MP approves publications" on, is an MP active (the rule only works then), how many wait, may the caller decide. Switch it with POST /office/constituencies/{key}/mp-approval.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/approval-state", auth: "required", limit: { user: 30, ip: 60 } }, approvalState); }
