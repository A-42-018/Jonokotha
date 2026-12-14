import type { APIRequestContext } from "@playwright/test";

/**
 * True when the server under test is `next dev`. Its pages carry the hot-reload client and the dev tools, and React's development build uses eval,
 * so the first-load size and the Content-Security-Policy checks say nothing about it: they are judged against `npm run build` then `npm start`
 * (CI does exactly that).
 */
export async function isDevServer(request: APIRequestContext): Promise<boolean> {
  const html = await (await request.get("/")).text();
  return /hmr-client|next-devtools/.test(html);
}
