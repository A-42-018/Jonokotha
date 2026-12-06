import { run } from "@/lib/api";
import { publicFingerprints } from "@/lib/audit/chain";

// GET /api/v1/audit/fingerprints?limit=: public. One fingerprint per finished UTC day: counts and hashes, no personal data.
// Copy them somewhere outside the database: only then can a rewrite of the whole history be seen (docs/aibc/tamper-evident-history.md).
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/audit/fingerprints", auth: "optional", limit: { ip: 60 } }, async (c) => ({
    data: await publicFingerprints(c.sb, Number(c.url.searchParams.get("limit") ?? 60)),
    headers: { "cache-control": "public, max-age=300" },
  }));
}
