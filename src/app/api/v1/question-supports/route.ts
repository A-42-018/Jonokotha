import { run } from "@/lib/api";
import { listQuestionSupports } from "@/lib/question-support";

export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/question-supports", auth: "optional", limit: { ip: 120 } }, listQuestionSupports); }
