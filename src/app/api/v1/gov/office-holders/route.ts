import { run } from "@/lib/api";
import { listOfficeHolders } from "@/lib/gov";

// GET /api/v1/gov/office-holders?body=<slug>&title=&current=1: published and ended holders of verified bodies. Public; behind the `gov_directory` flag.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/gov/office-holders", auth: "optional", limit: { ip: 120 }, feature: "gov_directory" }, listOfficeHolders); }
