import { run } from "@/lib/api";
import { publicDocs } from "@/lib/docs/service";

// GET /api/v1/docs: the live docs page as data. 404 feature_disabled while it is closed (administrators excepted).
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/docs", auth: "optional", limit: { ip: 60 } }, publicDocs);
}
