import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { serviceClient } from "@/lib/supabase/service";

// Scheduled (Bearer CRON_SECRET), once a day: writes the fingerprint of the day that just finished (UTC). Calling it again the same day changes nothing.
// It reads the case history and writes one row of counts and hashes; no case is touched and nothing is sent anywhere.
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ code: "unauthenticated", message: "Not allowed.", field_errors: {}, request_id: null }, { status: 401 });
  const sb = serviceClient();
  if (!sb) return NextResponse.json({ data: { note: "service role not configured" } }, { status: 503 });
  const { data, error } = await sb.rpc("record_chain_fingerprint");
  if (error) return NextResponse.json({ code: "internal_error", message: "The fingerprint could not be recorded.", field_errors: {}, request_id: null }, { status: 500 });
  const r = data as { day: string; case_count: number; event_count: number; fingerprint: string };
  return NextResponse.json({ data: { day: r.day, case_count: r.case_count, event_count: r.event_count, fingerprint: r.fingerprint } });
}
export const GET = POST;
