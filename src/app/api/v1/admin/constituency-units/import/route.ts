import { run } from "@/lib/api";
import { importConstituencyUnits } from "@/lib/hierarchy";

// POST {source: {name, url, license, fetched_at, reviewed_by, country?}, items: [{constituency_key, unit_codes[]}]} (max 500): admin imports which units each constituency covers
// from a sourced file (the Election Commission delimitation gazette). The second reviewer is recorded. Audited. Repeatable.
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/constituency-units/import", auth: "required", limit: { user: 5, ip: 20 }, maxBytes: 512 * 1024 }, importConstituencyUnits); }
