import { NextResponse } from "next/server";
import { z } from "zod";
import { cronAuthorized } from "@/lib/cron-auth";
import { serviceClient } from "@/lib/supabase/service";

// Scheduled real-model quality run (WP 1c): the workflow posts the metrics of one run here (Bearer CRON_SECRET) and they appear in /admin/ai-evals.
// Metrics are numbers or short strings about invented evaluation text; no citizen text and no model output is stored.
const Body = z.strictObject({
  dataset_name: z.string().trim().min(2).max(80), dataset_size: z.number().int().min(1).max(1_000_000), model: z.string().max(80).optional(),
  prompt_versions: z.record(z.string().max(40), z.string().max(40)).default({}),
  metrics: z.record(z.string().max(60), z.union([z.number(), z.string().max(200), z.null()])), notes: z.string().trim().max(1000).optional(),
});
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ code: "unauthenticated", message: "Not allowed.", field_errors: {}, request_id: null }, { status: 401 });
  const sb = serviceClient();
  if (!sb) return NextResponse.json({ data: { note: "service role not configured" } }, { status: 503 });
  const raw = await req.text();
  if (raw.length > 8 * 1024) return NextResponse.json({ code: "payload_too_large", message: "Too large.", field_errors: {}, request_id: null }, { status: 413 });
  let json: unknown; try { json = JSON.parse(raw); } catch { return NextResponse.json({ code: "invalid_json", message: "Body must be valid JSON.", field_errors: {}, request_id: null }, { status: 400 }); }
  const b = Body.safeParse(json);
  if (!b.success) return NextResponse.json({ code: "validation_failed", message: "Invalid body.", field_errors: Object.fromEntries(b.error.issues.map((i) => [i.path.join(".") || "_", i.message])), request_id: null }, { status: 422 });
  const { data, error } = await sb.from("ai_eval_runs").insert({ dataset_name: b.data.dataset_name, dataset_size: b.data.dataset_size, model: b.data.model ?? null, prompt_versions: b.data.prompt_versions, metrics: b.data.metrics, notes: b.data.notes ?? null }).select("id").single();
  if (error) return NextResponse.json({ code: "internal_error", message: "Could not record the run.", field_errors: {}, request_id: null }, { status: 500 });
  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}
