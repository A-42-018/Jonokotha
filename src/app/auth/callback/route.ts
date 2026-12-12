import { NextResponse } from "next/server";
import { safeNext } from "@/lib/guard";
import { landingUrl } from "@/lib/landing";
import { supabaseServer } from "@/lib/supabase/server";

// Landing after an email link or a Google/Facebook sign-in: exchanges the one-time code for a session cookie, then goes to /auth/landing, which picks the page for the role (or keeps `next`, a same-site path, when the role can open it). A provider error or a bad code goes back to the sign-in page.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"), "");
  if (code) {
    const { error } = await (await supabaseServer()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(landingUrl(next), url.origin));
  }
  return NextResponse.redirect(new URL(`/login?error=link${next ? `&next=${encodeURIComponent(next)}` : ""}`, url.origin));
}
