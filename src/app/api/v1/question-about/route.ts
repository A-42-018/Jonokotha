import { run } from "@/lib/api";
import { listQuestionsAbout } from "@/lib/question-about";

export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/question-about", auth: "optional", limit: { ip: 120 } }, listQuestionsAbout); }
