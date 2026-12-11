import { createClient } from "@supabase/supabase-js";
import { clientIp } from "@/lib/http";
import { sharedRateLimit } from "@/lib/rate-limit-shared";
import { WIDGET_HEADERS, widgetData, widgetHtml } from "@/lib/widget";

// GET /embed/{constituency key}?lang=bn|en: the area widget for other websites (P5-20, docs/widget.md). No sign-in, no cookies.
export async function GET(req: Request, ctx: RouteContext<"/embed/[key]">) {
  const plain = (status: number, text: string, extra: Record<string, string> = {}) => new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...extra } });
  const limit = await sharedRateLimit("embed", clientIp(req), 120);
  if (!limit.ok) return plain(429, "Too many requests.", { "retry-after": String(limit.retryAfterSec) });
  const url = new URL(req.url);
  const lang = url.searchParams.get("lang") === "en" ? "en" : "bn";
  try {
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
    const data = await widgetData(sb, (await ctx.params).key);
    if (!data) return plain(404, "Area not found.");
    const site = (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? url.origin).replace(/\/$/, "");
    return new Response(widgetHtml(data, lang, site), { headers: { ...WIDGET_HEADERS, "cache-control": "public, max-age=300, s-maxage=900" } });
  } catch (e) {
    console.error("[embed]", e instanceof Error ? e.message : e);
    return plain(503, "The widget is unavailable right now.");
  }
}
