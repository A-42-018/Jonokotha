import { run } from "@/lib/api";
import { coverageGap } from "@/lib/office-ops-service";

// GET /api/v1/office/coverage-gap?constituency=&days=&cell_m=: where few or no reports came in. Counts under 5 are never returned (the database withholds them).
export async function GET(req: Request) {
  return run(req, {}, { name: "GET /api/v1/office/coverage-gap", auth: "required", limit: { user: 30, ip: 60 } }, coverageGap);
}
