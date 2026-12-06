import { run } from "@/lib/api";
import { getAnswerCheckSummary } from "@/lib/answer-check";

export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/answer-check", auth: "optional", limit: { ip: 120 } }, getAnswerCheckSummary); }
