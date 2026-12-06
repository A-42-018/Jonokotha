import { run } from "@/lib/api";
import { approvalQueue } from "@/lib/office-screens-service";

// GET ?constituency=&status=: what waits for the MP's approval (announcements, public replies, project changes), with the text to decide on. Decide with POST /office/approvals/{id}/decision.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/approval-queue", auth: "required", limit: { user: 30, ip: 60 } }, approvalQueue); }
