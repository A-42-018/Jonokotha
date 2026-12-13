import { run } from "@/lib/api";
import { MAX_UPLOAD_BYTES } from "@/lib/media";
import { engineerAddPhoto, engineerPhotos, FEATURE } from "@/lib/work-orders";

// GET: photos of the order with 5-minute links. POST (multipart: file, phase, caption?): the engineer adds a progress or completion photo.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/engineer/work-orders/[id]/photos">) {
  return run(req, await ctx.params, { name: "GET /api/v1/engineer/work-orders/{id}/photos", auth: "required", limit: { user: 60, ip: 90 }, feature: FEATURE }, engineerPhotos);
}
export async function POST(req: Request, ctx: RouteContext<"/api/v1/engineer/work-orders/[id]/photos">) {
  return run(req, await ctx.params, { name: "POST /api/v1/engineer/work-orders/{id}/photos", auth: "required", limit: { user: 20, ip: 40 }, rawBody: true, maxBytes: MAX_UPLOAD_BYTES + 64 * 1024, feature: FEATURE }, engineerAddPhoto);
}
