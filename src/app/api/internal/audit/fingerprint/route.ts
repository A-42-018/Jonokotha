import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { recordMissingFingerprints } from "@/lib/audit/chain";
import { serviceClient } from "@/lib/supabase/service";

// Scheduled (Bearer CRON_SECRET), once a day: writes the fingerprint of every finished UTC day that is still missing, oldest first (normally just yesterday; more after a paused host). Calling it again changes nothing.
// It reads the case history and writes one row of counts and hashes; no case is touched and nothing is sent anywhere.
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ code: "unauthenticated", message: "Not allowed.", field_errors: {}, request_id: null }, { status: 401 });
  const sb = serviceClient();
  if (!sb) return NextResponse.json({ data: { note: "service role not configured" } }, { status: 503 });
  try {
    const { recorded, skipped } = await recordMissingFingerprints(sb);
    const last = recorded[recorded.length - 1];
    return NextResponse.json({ data: { ...last, newly_checked_days: recorded.length, skipped_older_days: skipped } });
  } catch {
    return NextResponse.json({ code: "internal_error", message: "The fingerprint could not be recorded.", field_errors: {}, request_id: null }, { status: 500 });
  }
}
export const GET = POST;
