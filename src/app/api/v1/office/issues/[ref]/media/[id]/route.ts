import { z } from "zod";
import { ApiError, fromDbError, parse, run } from "@/lib/api";

const Checklist = z.strictObject({ no_bystanders: z.boolean(), no_children: z.boolean(), no_plates: z.boolean(), sound_ok: z.boolean() });
const Body = z.strictObject({ visibility: z.enum(["private", "office", "public"]), status: z.enum(["approved", "rejected"]), checklist: Checklist.optional() });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /office/issues/{ref}/media/{id}: the office approves or rejects a photo or video and decides whether it may be shown publicly. A public video needs all four checklist ticks (migration 0300).
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/issues/[ref]/media/[id]">) {
  const params = await ctx.params;
  return run(req, params, { name: "POST /api/v1/office/issues/{ref}/media/{id}", auth: "required", limit: { user: 60, ip: 120 } }, async (c) => {
    if (!UUID.test(params.id)) throw new ApiError("not_found", "Photo not found.");
    const b = parse(Body, c.body);
    const args = { p_media: params.id, p_visibility: b.visibility, p_status: b.status };
    const { error, data } = await c.sb.rpc("review_issue_media", b.checklist ? { ...args, p_checklist: b.checklist } : args);
    if (error) throw fromDbError(error);
    return { data };
  });
}
