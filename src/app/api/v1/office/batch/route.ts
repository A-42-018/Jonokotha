import { run } from "@/lib/api";
import { runBatch } from "@/lib/office-ops-service";

// POST /api/v1/office/batch  { action: "acknowledge" | "assign_me", refs: [...], confirm: true }
// Runs the same audited actions as the single-case endpoints, one case at a time, and answers with one result per case. Without confirm: true nothing runs.
export async function POST(req: Request) {
  return run(req, {}, { name: "POST /api/v1/office/batch", auth: "required", limit: { user: 10, ip: 30 }, idempotency: "optional" }, runBatch);
}
