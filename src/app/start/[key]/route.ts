import { NextResponse, type NextRequest } from "next/server";
import { CONSTITUENCY_COOKIE, KEY_RE } from "@/lib/constituency";

/**
 * Where the printed QR codes lead (BM-5): chooses the area on this phone, then opens the report form, or with `?to=figures`
 * the area's figures. An unknown key changes nothing.
 */
export async function GET(req: NextRequest, { params }: RouteContext<"/start/[key]">) {
  const { key } = await params;
  const to = req.nextUrl.searchParams.get("to") === "figures" ? "/transparency" : "/report";
  // A relative Location keeps the visitor on the address they scanned, also behind a proxy.
  const res = new NextResponse(null, { status: 307, headers: { location: to } });
  if (KEY_RE.test(key)) res.cookies.set(CONSTITUENCY_COOKIE, key, { path: "/", maxAge: 31_536_000, sameSite: "lax" });
  return res;
}
