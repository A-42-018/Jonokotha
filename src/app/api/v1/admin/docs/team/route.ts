import { run } from "@/lib/api";
import { saveMember } from "@/lib/docs/service";

// Add a team member, or change one (with `id`).
export async function POST(req: Request) {
  return run(req, {}, { name: "POST /api/v1/admin/docs/team", auth: "required", limit: { user: 60 } }, saveMember);
}
