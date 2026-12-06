import { run } from "@/lib/api";
import { redeemRecoveryCode } from "@/lib/mfa-service";

// POST {code}: lost the phone. A valid one-time code removes the old authenticator so a new one can be linked. Strictly rate limited.
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/mfa/recovery", auth: "required", limit: { user: 5, ip: 10 } }, redeemRecoveryCode); }
