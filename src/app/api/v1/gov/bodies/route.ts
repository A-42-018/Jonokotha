import { run } from "@/lib/api";
import { listBodies } from "@/lib/gov";

// GET /api/v1/gov/bodies?kind=&level=&parent=<slug>&q=&limit=&after=<slug>: verified government bodies. Public; off until the `gov_directory` flag is switched on.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/gov/bodies", auth: "optional", limit: { ip: 120 }, feature: "gov_directory" }, listBodies); }
