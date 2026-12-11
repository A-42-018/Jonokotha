import { run } from "@/lib/api";
import { officeAddFile } from "@/lib/notices";

// POST: multipart field "file" (PDF, JPEG or PNG, 10 MB at most; the bytes are checked and scanned) or JSON {url, title?} for an official link. Drafts only.
export async function POST(req: Request, ctx: RouteContext<"/api/v1/office/gov/notices/[ref]/files">) {
  return run(req, await ctx.params, { name: "POST /api/v1/office/gov/notices/{ref}/files", auth: "required", feature: "gov_publishers", limit: { user: 20, ip: 40 }, rawBody: true, maxBytes: 11_000_000 }, officeAddFile);
}
