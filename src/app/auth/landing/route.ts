import { NextResponse } from "next/server";
import { currentWho } from "@/lib/landing-server";
import { resolveLanding } from "@/lib/landing";

// Where everyone goes right after a session exists (password, social, emailed code, demo login, email link, a visit to /login while signed in).
// The roles come from the database for this session; `next` is kept only when this role can open it, `as` only when the account holds that role.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = url.searchParams.get("next");
  const who = await currentWho().catch(() => null);
  const go = (to: string) => NextResponse.redirect(new URL(to, url.origin), 303);
  if (!who) return go(`/login?need=1${next ? `&next=${encodeURIComponent(next)}` : ""}`);
  const landing = resolveLanding(who, next, url.searchParams.get("as"));
  if (landing.kind === "go") return go(landing.to);
  return go(`/auth/continue${next ? `?next=${encodeURIComponent(next)}` : ""}`);
}
