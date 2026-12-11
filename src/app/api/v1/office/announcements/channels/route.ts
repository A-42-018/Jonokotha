import { run } from "@/lib/api";
import { announcementChannels } from "@/lib/reps-projects";

// GET ?constituency=: which extra channels an announcement can go out on, and how many people each reaches. MP or office manager of that area.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/announcements/channels", auth: "required", limit: { user: 60, ip: 120 } }, announcementChannels); }
