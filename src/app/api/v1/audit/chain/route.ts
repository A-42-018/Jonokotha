import { run } from "@/lib/api";
import { exportChain } from "@/lib/audit/chain";

// GET /api/v1/audit/chain?issue=&after=&cases=: administrators only (the database function checks and writes an audit row). The export for
// `npm run verify:chain`: hashes of the case history, no case text. Pages by whole cases: pass next_after as `after` for the next page.
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/audit/chain", auth: "required", limit: { user: 10, ip: 20 } }, async (c) => {
    const q = c.url.searchParams;
    return { data: await exportChain(c.sb, { issue: q.get("issue"), after: q.get("after"), cases: Number(q.get("cases") ?? 500) || 500 }), headers: { "cache-control": "no-store" } };
  });
}
