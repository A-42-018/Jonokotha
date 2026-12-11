import { ApiError, run } from "@/lib/api";
import { MAX_UPLOAD_BYTES } from "@/lib/media";
import { readPaper } from "@/lib/paper-scan";

// POST /api/v1/ai/read-paper (multipart: file): the text of a photographed page, for the person to check. Nothing is stored.
export async function POST(req: Request) {
  return run(req, {}, { name: "POST /api/v1/ai/read-paper", auth: "required", limit: { user: 6, ip: 20 }, maxBytes: MAX_UPLOAD_BYTES + 64 * 1024, rawBody: true }, async (c) => {
    const file = (await c.req.formData().catch(() => null))?.get("file");
    if (!(file instanceof File)) throw new ApiError("validation_failed", "Send the photo as the multipart field 'file'.", { file: "required" });
    if (file.size > MAX_UPLOAD_BYTES) throw new ApiError("validation_failed", "The photo is too large.", { file: "size" });
    return { data: await readPaper(new Uint8Array(await file.arrayBuffer()), { actorId: c.user!.id, requestId: c.rid }) };
  });
}
