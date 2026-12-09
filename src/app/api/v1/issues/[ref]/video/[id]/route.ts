import { run } from "@/lib/api";
import { cancelVideo } from "@/lib/video";

// DELETE: the reporter takes back their own video (unfinished, failed or unwanted) unless the office already made it public.
export async function DELETE(req: Request, ctx: RouteContext<"/api/v1/issues/[ref]/video/[id]">) {
  return run(req, await ctx.params, { name: "DELETE /api/v1/issues/{ref}/video/{id}", auth: "required", limit: { user: 10, ip: 30 }, feature: "video_reports" }, cancelVideo);
}
