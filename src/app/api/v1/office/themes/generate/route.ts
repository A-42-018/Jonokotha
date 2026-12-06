import { run } from "@/lib/api";
import { generateThemes } from "@/lib/themes/service";

// Costs a model call: a few runs per minute per person is plenty for a human who then reads the drafts.
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/office/themes/generate", auth: "required", limit: { user: 4, ip: 20 } }, generateThemes); }
