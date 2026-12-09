import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { healthAlerts, sendAlert, type Health } from "@/lib/monitor";
import { runDueSources } from "@/lib/ingest/run";
import { purgeStorage } from "@/lib/storage-purge";
import { serviceClient } from "@/lib/supabase/service";

// Scheduled job (daily is enough; Vercel Cron sends the CRON_SECRET header): retention sweep, account erasure after the
// grace period, storage cleanup for erased photos, and a health check that alerts through ALERT_WEBHOOK_URL.
export async function POST(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ code: "unauthenticated", message: "Not allowed.", field_errors: {}, request_id: null }, { status: 401 });
  const sb = serviceClient();
  if (!sb) return NextResponse.json({ data: { note: "service role not configured" } });
  const { data: ret, error } = await sb.rpc("run_retention");
  const gone = await purgeStorage(sb, ret as { storage_paths?: string[]; video_paths?: string[] } | null);
  // Video slots that were never finished (migration 0300). Until that migration is applied the call fails and is skipped.
  const stale = await sb.rpc("sweep_stale_video_uploads");
  const staleGone = stale.error ? { videos_removed: 0 } : await purgeStorage(sb, stale.data as { video_paths?: string[] });
  const { data: health } = await sb.rpc("ops_health");
  const alerts = health ? healthAlerts(health as Health) : [];
  if (error) alerts.push("retention sweep failed");
  // Phase 6: refresh due public-data sources (none run until a person has checked a licence and enabled the source) and expire stale helplines.
  const ingestion = await runDueSources(sb).catch(() => [{ key: "*", status: "error" }]);
  const { data: pilot } = await sb.rpc("ops_pilot_maintenance");
  const alerted = await sendAlert(alerts);
  const { storage_paths: _p, video_paths: _v, ...summary } = (ret ?? {}) as Record<string, unknown>;
  void _p; void _v;
  return NextResponse.json({ data: { retention: summary, photos_removed: gone.photos_removed, videos_removed: gone.videos_removed, stale_videos_removed: staleGone.videos_removed, health, alerts, alerted, ingestion, pilot } }, { status: error ? 500 : 200 });
}
export const GET = POST;
