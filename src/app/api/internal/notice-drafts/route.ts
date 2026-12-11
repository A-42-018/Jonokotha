import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { runAutoDrafts } from "@/lib/notice-ai";
import { serviceClient } from "@/lib/supabase/service";

// Scheduled job (hourly after the collector, .github/workflows/collector.yml): AI draft for one collected notice, within the daily cap (notice_ai_daily_cap),
// only while the flag notice_ai_drafts is on and a model provider is configured. Authorization: Bearer $CRON_SECRET.
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ code: "unauthenticated", message: "Not allowed.", field_errors: {}, request_id: null }, { status: 401 });
  const sb = serviceClient();
  if (!sb) return NextResponse.json({ data: { note: "service role not configured" } });
  return NextResponse.json({ data: await runAutoDrafts(sb) });
}
export const GET = POST;
