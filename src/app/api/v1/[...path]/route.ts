import { ApiError, newRequestId, problem } from "@/lib/api";

// Any /api/v1 address that no route handles: the same JSON error as everywhere else, not the HTML not-found page.
function notFound(req: Request) {
  return problem(new ApiError("not_found", "No such API endpoint."), newRequestId(req));
}
export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
export const HEAD = notFound;
export const OPTIONS = notFound;
