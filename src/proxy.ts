import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { securityHeaders } from "./lib/security-headers";

// Refreshes the Supabase auth session cookie on each request (this proxy only keeps the cookie fresh; pages and handlers do their own checks).
export async function proxy(req: NextRequest) {
  // Review pages under /dev do not exist in production. A page-level notFound() would keep status 200 here, because the root loading UI has
  // already started the response (Next.js: streaming pages begin with 200), so the answer is a real 404 given before rendering (B9).
  const p = req.nextUrl.pathname;
  if (process.env.NODE_ENV === "production" && (p === "/dev" || p.startsWith("/dev/"))) {
    const nf = NextResponse.rewrite(new URL("/_not-found-dev", req.url), { status: 404 });
    for (const [k, v] of Object.entries(securityHeaders())) nf.headers.set(k, v);
    return nf;
  }
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  // getClaims() refreshes an expiring session (and rewrites the cookie) like getUser() did, but checks the token's signature here with the
  // project's public key instead of asking the auth server on every request. That removed one trip to the database region from every page,
  // prefetch and API call. A project on the old shared secret falls back to getUser() inside the library, so nothing gets weaker.
  await sb.auth.getClaims();
  for (const [k, v] of Object.entries(securityHeaders())) res.headers.set(k, v);
  return res;
}

// /embed is left out: it is the widget other sites put in a frame, so it sets its own headers and reads no session (src/lib/widget.ts).
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|illustrations|sw.js|embed/|.*\\.svg$).*)"] };
