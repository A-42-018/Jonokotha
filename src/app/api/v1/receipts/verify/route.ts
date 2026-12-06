import { run } from "@/lib/api";
import { verifyReceipt } from "@/lib/receipt/verify";

// GET /api/v1/receipts/verify?ref=&sig=: public. Authentic, withdrawn or cannot_verify; a private report shows only its reference and filing date.
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/receipts/verify", auth: "optional", limit: { ip: 60 } }, async (c) => {
    const q = c.url.searchParams;
    return { data: await verifyReceipt(c.sb, (q.get("ref") ?? "").slice(0, 60), (q.get("sig") ?? "").slice(0, 80)) };
  });
}
