import { run } from "@/lib/api";
import { adminCategoryMap, adminSetCategory } from "@/lib/gov";

// GET: categories with their mapped bodies. POST {category, body_slug, basis?, note?, remove?}: set or remove one entry. For statistics only; report routing is not changed. Audited.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/admin/gov/category-map", auth: "required", limit: { user: 60, ip: 120 } }, adminCategoryMap); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/admin/gov/category-map", auth: "required", limit: { user: 30, ip: 60 } }, adminSetCategory); }
