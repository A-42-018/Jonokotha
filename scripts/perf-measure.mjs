// Timing of the main flows against a running server (`npm run build` then `npm start -- -p 3055`).
// Usage: node --env-file=.env.local scripts/perf-measure.mjs [base-url] [label]
// Needs a local Supabase (its demo keys are in .env.local). It creates two test users (a citizen and an office manager) through the
// admin API, signs them in, and prints the median and slowest of N requests per flow as a markdown table. Local only: it refuses a
// Supabase address that is not on this machine, so it can never write test data into a real project.
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const BASE = process.argv[2] ?? "http://localhost:3055";
const LABEL = process.argv[3] ?? "run";
const N = Number(process.env.PERF_RUNS ?? 15);
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL, ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !/^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(URL_)) throw new Error("Refusing to run: NEXT_PUBLIC_SUPABASE_URL must be a local Supabase.");
const admin = createClient(URL_, SERVICE, { auth: { persistSession: false } });

async function user(email, role) {
  const jar = new Map();
  const sb = createServerClient(URL_, ANON, { cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach(({ name, value }) => jar.set(name, value)) } });
  let r = await sb.auth.signInWithPassword({ email, password: "perf-test-password-1" });
  if (r.error) {
    const made = await admin.auth.admin.createUser({ email, password: "perf-test-password-1", email_confirm: true });
    if (made.error) throw made.error;
    r = await sb.auth.signInWithPassword({ email, password: "perf-test-password-1" });
    if (r.error) throw r.error;
  }
  const id = r.data.user.id;
  if (role !== "citizen") {
    await admin.from("profiles").update({ role: "staff" }).eq("id", id);
    const { data: c } = await admin.from("constituencies").select("id").eq("is_active", true).eq("key", "demo-1").maybeSingle();
    await admin.from("office_members").upsert({ user_id: id, constituency_id: c.id, office_role: "office_manager", status: "active" }, { onConflict: "user_id,constituency_id,office_role", ignoreDuplicates: true });
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
}

const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
async function time(path, { cookie, method = "GET", headers = {}, body } = {}) {
  const t0 = performance.now();
  const res = await fetch(BASE + path, { method, redirect: "manual", headers: { ...(cookie ? { cookie } : {}), ...headers }, body });
  const ttfb = performance.now() - t0;
  const text = await res.text();
  if (res.status >= 400 && process.env.PERF_DEBUG) console.error(method, path, res.status, text.slice(0, 300));
  return { ttfb, total: performance.now() - t0, status: res.status };
}
const PROXY = new globalThis.URL(URL_).origin;   // the latency proxy (scripts/latency-proxy.mjs) when used, otherwise there are no counts
const DELAY = Number(process.env.PERF_DELAY_MS ?? 0);
const ctl = (p) => fetch(PROXY + p).then((r) => r.text()).catch(() => "");
const rows = [];
async function flow(name, path, opts = {}, runs = N) {
  if (typeof opts !== "function") await time(path, opts);   // warm-up (a report is not sent twice just to warm up)
  const r = []; let status = 0;
  for (let i = 0; i < runs; i++) { const o = typeof opts === "function" ? opts(i) : opts; const x = await time(path, o); r.push(x); status = x.status; }
  await ctl("/__reset");
  await time(path, typeof opts === "function" ? opts(999) : opts);
  const stats = await ctl("/__stats");
  const calls = (() => { try { return JSON.parse(stats).count; } catch { return "-"; } })();
  rows.push({ calls, name, status, ttfb: med(r.map((x) => x.ttfb)), total: med(r.map((x) => x.total)), max: Math.max(...r.map((x) => x.total)) });
}

const citizen = await user(`perf-citizen-${Date.now().toString(36)}@example.test`, "citizen");
const office = await user(`perf-office@example.test`, "office");
await ctl(`/__delay?ms=${DELAY}`);

await flow("Home, signed out (page load)", "/");
await flow("Home, signed in (page load)", "/", { cookie: citizen });
await flow("Login page", "/login");
await flow("Report form page, signed in", "/report", { cookie: citizen });
await flow("My reports page (/me)", "/me", { cookie: citizen });
await flow("Area page", "/area", { cookie: citizen });
await flow("Ideas page", "/ideas", { cookie: citizen });
await flow("Office queue (/office), office manager", "/office", { cookie: office });
await flow("API: list public issues", "/api/v1/issues?limit=20", { cookie: citizen });
await flow("API: list constituencies", "/api/v1/constituencies/search?q=dh", { cookie: citizen });
const post = (i) => ({ cookie: citizen, method: "POST", headers: { "content-type": "application/json", "idempotency-key": `perf-${Date.now().toString(36)}-${i}` }, body: JSON.stringify({ title: "Broken road near the market", category: "roads", description: "The road near the market has a large hole that floods when it rains and is unsafe at night.", area: "Dhaka", constituencyId: "demo-1" }) });
await flow("API: submit a report (POST /api/v1/issues)", "/api/v1/issues", post, 3);

console.log(`\n### ${LABEL} (median of ${N}, report submit of 3; milliseconds; simulated one-way database delay ${DELAY} ms)\n\n| Flow | Status | Database calls | First byte | Complete | Slowest |\n|---|---|---|---|---|---|`);
for (const r of rows) console.log(`| ${r.name} | ${r.status} | ${r.calls} | ${Math.round(r.ttfb)} | ${Math.round(r.total)} | ${Math.round(r.max)} |`);
