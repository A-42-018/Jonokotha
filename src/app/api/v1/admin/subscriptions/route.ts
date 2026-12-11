import { run } from "@/lib/api";
import { listSubscriptions, setSubscription } from "@/lib/plan-service";

// GET: every office with a plan. PUT: assign or change one office's plan. Administrators only; changes are audited.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/subscriptions", auth: "required", limit: { user: 30, ip: 60 } }, listSubscriptions); }
export async function PUT(req: Request) { return run(req, {}, { name: "PUT /api/v1/admin/subscriptions", auth: "required", limit: { user: 20, ip: 60 } }, setSubscription); }
