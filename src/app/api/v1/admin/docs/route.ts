import { run } from "@/lib/api";
import { adminDocs, saveSettings } from "@/lib/docs/service";

// Live docs administration: everything the editor needs (GET), and the access window, section order and team name (POST).
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/admin/docs", auth: "required", limit: { user: 120 } }, adminDocs);
}
export async function POST(req: Request) {
  return run(req, {}, { name: "POST /api/v1/admin/docs", auth: "required", limit: { user: 60 } }, saveSettings);
}
