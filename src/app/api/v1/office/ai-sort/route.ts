import { run } from "@/lib/api";
import { runAiSort } from "@/lib/ai/priority-service";

// The model calls run side by side with a 45 second limit each.
export const maxDuration = 60;

// POST /api/v1/office/ai-sort {constituency, redo?}: the office's "sort the problems with AI" button. Staff with `assign` only. Suggestions only; no case changes.
export async function POST(req: Request) {
  return run(req, {}, { name: "POST /api/v1/office/ai-sort", auth: "required", limit: { user: 4, ip: 10 }, feature: "ai_priority_sort" }, async (c) => ({ data: await runAiSort(c) }));
}
