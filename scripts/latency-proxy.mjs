// A local stand-in for "the database is far away". Sits in front of a local Supabase (default 127.0.0.1:54321), waits before sending each
// request on and again before returning the answer, and counts the requests, so a page can be timed as if every database call crossed an ocean.
//   node scripts/latency-proxy.mjs [listen-port=54399] [target=http://127.0.0.1:54321]
// Control (not forwarded):  GET /__delay?ms=100   one-way delay in ms (a round trip costs twice this)
//                           GET /__reset          zero the counter     GET /__stats   { count, paths: [...] }
import http from "node:http";

const PORT = Number(process.argv[2] ?? 54399);
const TARGET = new URL(process.argv[3] ?? "http://127.0.0.1:54321");
let delay = 0, log = [];
const agent = new http.Agent({ keepAlive: true });
const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/__delay") { delay = Number(u.searchParams.get("ms") ?? 0); return res.end(String(delay)); }
  if (u.pathname === "/__reset") { log = []; return res.end("ok"); }
  if (u.pathname === "/__stats") { res.setHeader("content-type", "application/json"); return res.end(JSON.stringify({ count: log.length, paths: log })); }
  log.push(`${req.method} ${u.pathname}`);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  await sleep(delay);
  const up = http.request({ host: TARGET.hostname, port: TARGET.port, path: req.url, method: req.method, headers: { ...req.headers, host: TARGET.host }, agent }, async (r) => {
    const out = [];
    for await (const c of r) out.push(c);
    await sleep(delay);
    res.writeHead(r.statusCode ?? 502, r.headers);
    res.end(Buffer.concat(out));
  });
  up.on("error", () => { res.statusCode = 502; res.end(); });
  up.end(Buffer.concat(chunks));
}).listen(PORT, "127.0.0.1", () => console.log(`latency proxy on ${PORT} -> ${TARGET.origin}`));
