import { ApiError, run } from "@/lib/api";
import { receiptSigningConfigured, signFiling, verifyUrl } from "@/lib/receipt/sign";
import { ownFiling } from "@/lib/receipt/verify";

// GET /api/v1/issues/{ref}/receipt: the signed receipt data for a report the caller filed. No text, name, contact or location.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/issues/[ref]/receipt">) {
  const params = await ctx.params;
  return run(req, params, { name: "GET /api/v1/issues/{ref}/receipt", auth: "required", limit: { user: 30, ip: 60 } }, async (c) => {
    const f = await ownFiling(c.sb, c.user!.id, params.ref);
    if (!f) throw new ApiError("not_found", "Report not found.");
    const sig = signFiling(f.ref, f.filed_on);
    const base = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? c.url.origin;
    return { data: { ref: f.ref, filed_on: f.filed_on, signed: !!sig && receiptSigningConfigured(), verify_url: sig ? verifyUrl(base, f.ref, sig) : null } };
  });
}
