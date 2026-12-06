import { z } from "zod";
import { ApiError, parse, run } from "@/lib/api";
import { runShadowBatch, shadowReport } from "@/lib/ai/triage-service";

// Shadow mode (admin only; the database checks the role again). A back-test on closed cases: it never changes a case.
// GET: agreement numbers and the biggest differences. POST: check up to 50 more closed cases that have no back-test row yet.
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/shadow/triage", auth: "required", limit: { user: 60, ip: 120 } }, async (c) => {
    if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Only administrators can see the back-test.");
    return { data: await shadowReport(c) };
  });
}

const Body = z.object({ limit: z.number().int().min(1).max(50).default(25) }).strict();
export async function POST(req: Request) {
  return run(req, {}, { name: "POST /api/v1/shadow/triage", auth: "required", limit: { user: 10, ip: 30 }, maxBytes: 1024 }, async (c) => {
    const b = parse(Body, c.body);
    return { data: await runShadowBatch(c, b.limit) };
  });
}
