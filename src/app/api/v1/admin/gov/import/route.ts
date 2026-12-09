import { run } from "@/lib/api";
import { adminImportBodies } from "@/lib/gov";

// POST {source: {name, url, license, fetched_at}, items[<=500]}: a sourced list of bodies, parents first. Imported bodies are drafts. Admin only. Audited.
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/gov/import", auth: "required", limit: { user: 5, ip: 20 }, maxBytes: 512 * 1024 }, adminImportBodies); }
