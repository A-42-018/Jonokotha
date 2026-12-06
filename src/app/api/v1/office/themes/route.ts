import { run } from "@/lib/api";
import { listOfficeThemes } from "@/lib/themes/service";

export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/themes", auth: "required", limit: { user: 60, ip: 120 } }, listOfficeThemes); }
