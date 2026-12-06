import { run } from "@/lib/api";
import { listPublicThemes } from "@/lib/themes/service";

export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/themes", auth: "optional", limit: { ip: 120 } }, listPublicThemes); }
