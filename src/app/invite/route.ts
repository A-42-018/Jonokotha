import { NextResponse } from "next/server";
import { isToken } from "@/lib/invitation-view";

// The invitation email links to /invite?token=…; the invitation page lives at /join/[token]. An unreadable token goes to the sign-in page's invitation box.
export function GET(req: Request) {
  const url = new URL(req.url);
  const token = (url.searchParams.get("token") ?? "").toLowerCase();
  return NextResponse.redirect(new URL(isToken(token) ? `/join/${token}` : "/login?door=office", url.origin), 307);
}
