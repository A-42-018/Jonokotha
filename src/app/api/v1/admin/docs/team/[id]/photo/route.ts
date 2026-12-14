import { run } from "@/lib/api";
import { saveMemberPhoto } from "@/lib/docs/service";
import { MAX_UPLOAD_BYTES } from "@/lib/media";

// Upload a team member's photo (multipart field `file`). It is cut to one square size and stripped of metadata.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/docs/team/[id]/photo">) {
  const params = await ctx.params;
  return run(req, params, { name: "POST /api/v1/admin/docs/team/{id}/photo", auth: "required", limit: { user: 20 }, rawBody: true, maxBytes: MAX_UPLOAD_BYTES + 64 * 1024 }, saveMemberPhoto);
}
