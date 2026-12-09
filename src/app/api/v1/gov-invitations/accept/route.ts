import { run } from "@/lib/api";
import { acceptGovInvitation } from "@/lib/gov-members";

// POST {token}: accept a publisher invitation (single-use token, confirmed email must match). The result is a pending membership: an administrator still verifies it.
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/gov-invitations/accept", auth: "required", limit: { user: 10, ip: 30 } }, acceptGovInvitation); }
