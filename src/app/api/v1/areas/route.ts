import { run } from "@/lib/api";
import { listAreas } from "@/lib/hierarchy";

// GET /api/v1/areas?parent=<code>: the children of one area for the area picker (no parent = districts). Public, cached for a day.
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/areas", auth: "optional", limit: { ip: 120 } }, listAreas);
}
