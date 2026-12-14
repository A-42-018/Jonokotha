import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { securityHeaders } from "./lib/security-headers";

// Refreshes the Supabase auth session cookie on each request.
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
  await sb.auth.getUser();
  for (const [k, v] of Object.entries(securityHeaders())) res.headers.set(k, v);
  return res;
}

// /embed is left out: it is the widget other sites put in a frame, so it sets its own headers and reads no session (src/lib/widget.ts).
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|illustrations|sw.js|embed/|.*\\.svg$).*)"] };
