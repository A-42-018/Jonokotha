import { run } from "@/lib/api";
import { submitPilotRequest } from "@/lib/pilot-request-service";

// POST: an office asks for a free pilot from /for-offices. No account needed; consent required; a few tries per minute per address.
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/pilot-requests", auth: "optional", limit: { user: 5, ip: 5 }, maxBytes: 8_000 }, submitPilotRequest); }
