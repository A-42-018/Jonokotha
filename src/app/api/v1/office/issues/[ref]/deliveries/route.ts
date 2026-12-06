import { ApiError, run } from "@/lib/api";
import { can } from "@/lib/auth";
import { labelDelivery } from "@/lib/delivery-label";
import { serviceClient } from "@/lib/supabase/service";

const REF = /^[A-Za-z0-9-]{3,40}$/;

// GET /api/v1/office/issues/{ref}/deliveries: staff outbox for one case (WP 1b). Channel, time and one honest state per message
// (live, test or simulated). No message text, no recipient and no person's id. Office staff in scope only.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/office/issues/[ref]/deliveries">) {
  const params = await ctx.params;
  return run(req, params, { name: "GET /api/v1/office/issues/{ref}/deliveries", auth: "required", limit: { user: 60, ip: 120 } }, async (c) => {
    if (!REF.test(params.ref)) throw new ApiError("not_found", "Issue not found.");
    const { data: i } = await c.sb.from("issues").select("id,constituency_id,assigned_to,is_demo").eq("ref", params.ref).maybeSingle();
    if (!i) throw new ApiError("not_found", "Issue not found.");
    if (!can(c.actor, "view", { constituencyId: i.constituency_id, assignedTo: i.assigned_to })) throw new ApiError("forbidden", "You are not allowed to do this.");
    const svc = serviceClient();
    if (!svc) return { data: { available: false, rows: [] } };
    const demo = i.is_demo === true;
    const [{ data: notes }, { data: msgs }] = await Promise.all([
      svc.from("notifications").select("id").eq("ref", params.ref).limit(200),
      svc.from("channel_messages").select("channel,status,note,created_at").eq("direction", "out").eq("issue_ref", params.ref).order("created_at", { ascending: false }).limit(50),
    ]);
    const ids = (notes ?? []).map((n) => n.id as string);
    const { data: dels } = ids.length
      ? await svc.from("notification_deliveries").select("channel,status,last_error,created_at").in("notification_id", ids).order("created_at", { ascending: false }).limit(100)
      : { data: [] as { channel: string; status: string; last_error: string | null; created_at: string }[] };
    const rows = [
      ...(dels ?? []).map((d) => ({ channel: d.channel, at: d.created_at, ...labelDelivery({ status: d.status, reason: d.last_error, demo }) })),
      ...(msgs ?? []).map((m) => ({ channel: m.channel, at: m.created_at, ...labelDelivery({ status: m.status, reason: m.note, demo }) })),
    ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100);
    return { data: { available: true, rows } };
  });
}
