import { run } from "@/lib/api";
import { endDisasterMode, getDisasterMode, setDisasterMode } from "@/lib/disaster";

// Flood and cyclone mode (P5-7). GET ?constituency=: whether it is on. POST: switch on. DELETE ?constituency=: switch off.
export async function GET(req: Request) { return run(req, {}, { name: "GET /api/v1/office/disaster-mode", auth: "required", limit: { user: 60, ip: 120 } }, getDisasterMode); }
export async function POST(req: Request) { return run(req, {}, { name: "POST /api/v1/office/disaster-mode", auth: "required", limit: { user: 10, ip: 20 } }, setDisasterMode); }
export async function DELETE(req: Request) { return run(req, {}, { name: "DELETE /api/v1/office/disaster-mode", auth: "required", limit: { user: 10, ip: 20 } }, endDisasterMode); }
