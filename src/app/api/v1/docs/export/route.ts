import { run } from "@/lib/api";
import { exportDocs } from "@/lib/docs/service";

// GET /api/v1/docs/export: the live docs page as one Markdown file. Closed with the page.
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/docs/export", auth: "optional", limit: { ip: 30 } }, exportDocs);
}
