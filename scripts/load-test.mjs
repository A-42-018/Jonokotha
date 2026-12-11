// npm run load-test -- [--base http://localhost:3000] [--paths /about,/api/health] [--concurrency 10] [--seconds 10] [--warmup 3]
// A small load test with no dependency. It REFUSES any address that is not this machine (localhost, 127.0.0.1, [::1]) so it cannot be pointed at
// the live site by mistake. It sends plain GET requests, nothing signed in, nothing written. Prints the status counts, requests per second and
// the 50th, 95th and 99th percentile of the time to the last byte. The numbers describe THIS machine and ONE server process; they are not a capacity claim.
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf(n); return i >= 0 && a[i + 1] ? a[i + 1] : d; };
const base = new URL(opt("--base", "http://localhost:3000"));
if (!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)) { console.error(`Refused: ${base.hostname} is not this machine. This script only targets localhost.`); process.exit(2); }
const paths = opt("--paths", "/about,/accessibility,/help").split(",").map((p) => p.trim()).filter(Boolean);
if (paths.some((p) => !p.startsWith("/") || /^\/[A-Za-z]:|Program Files/.test(p))) { console.error("Each path must start with / (in Git Bash set MSYS_NO_PATHCONV=1, which stops it rewriting /about into a Windows path)."); process.exit(2); }
const conc = Math.min(Math.max(parseInt(opt("--concurrency", "10"), 10) || 10, 1), 200);
const seconds = Math.min(Math.max(parseFloat(opt("--seconds", "10")) || 10, 1), 120);
const warm = Math.max(parseInt(opt("--warmup", "3"), 10) || 0, 0);
const pct = (xs, p) => xs.length ? xs[Math.min(xs.length - 1, Math.floor((p / 100) * xs.length))] : NaN;

async function hit(url) {
  const t = performance.now();
  try { const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(30_000) }); await r.arrayBuffer(); return { s: r.status, ms: performance.now() - t }; }
  catch { return { s: "error", ms: performance.now() - t }; }
}
console.log(`target ${base.origin}  paths ${paths.join(" ")}  concurrency ${conc}  duration ${seconds}s  warm-up ${warm} request(s) per path (not counted)`);
for (const p of paths) for (let i = 0; i < warm; i++) await hit(new URL(p, base));

const res = Object.fromEntries(paths.map((p) => [p, []]));
const end = Date.now() + seconds * 1000; let n = 0; const t0 = performance.now();
await Promise.all(Array.from({ length: conc }, async () => { while (Date.now() < end) { const p = paths[n++ % paths.length]; res[p].push(await hit(new URL(p, base))); } }));
const wall = (performance.now() - t0) / 1000;
const row = (name, xs) => {
  const ok = xs.filter((x) => typeof x.s === "number" && x.s < 400), ms = xs.map((x) => x.ms).sort((x, y) => x - y), codes = {};
  for (const x of xs) codes[x.s] = (codes[x.s] ?? 0) + 1;
  console.log(`${name.padEnd(18)} n=${String(xs.length).padStart(6)}  ok=${((ok.length / Math.max(xs.length, 1)) * 100).toFixed(1)}%  p50=${pct(ms, 50).toFixed(0)}ms  p95=${pct(ms, 95).toFixed(0)}ms  p99=${pct(ms, 99).toFixed(0)}ms  max=${(ms[ms.length - 1] ?? NaN).toFixed(0)}ms  status ${JSON.stringify(codes)}`);
};
const all = Object.values(res).flat();
for (const p of paths) row(p, res[p]);
row("ALL", all);
console.log(`throughput ${(all.length / wall).toFixed(1)} requests/s over ${wall.toFixed(1)}s`);
