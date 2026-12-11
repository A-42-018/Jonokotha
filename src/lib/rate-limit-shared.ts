import { createHmac } from "node:crypto";
import { rateLimit } from "./rate-limit";
import { serviceClient } from "./supabase/service";

/**
 * The per-address limit, counted in the database so that all server instances share it (SEC-1, migration 0148).
 * RATE_LIMIT_STORE=database switches it on, =memory switches it off. Unset means automatic: on in production when the Supabase address and the
 * service key are both present, off otherwise (local work and tests never ask the database). When production runs without the settings, or the
 * switch is on without them, one warning line is logged (shared_rate_limit_off) saying the count is per server instance only. The in-memory count is always applied first, so a flood on one instance is refused without
 * asking the database; and if the database cannot answer, the in-memory verdict stands rather than refusing everyone.
 */

const TIMEOUT_MS = 800;
/** After a failure the database is left alone for this long, so an outage does not slow every request. */
const PAUSE_MS = 60_000;
let pausedUntil = 0;

let warned = false;
export function resetSharedPause() { pausedUntil = 0; warned = false; }

export type SharedStoreStatus = { mode: "database" | "memory"; reason: string };
/** Which count is used, and why. No secret value is read out; only whether it is present. */
export function sharedStoreStatus(env: NodeJS.ProcessEnv = process.env): SharedStoreStatus {
  const want = (env.RATE_LIMIT_STORE ?? "").trim().toLowerCase();
  const haveSettings = Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
  if (want === "memory") return { mode: "memory", reason: "RATE_LIMIT_STORE=memory" };
  if (want === "database") return haveSettings ? { mode: "database", reason: "RATE_LIMIT_STORE=database" } : { mode: "memory", reason: "RATE_LIMIT_STORE=database but NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing" };
  if (env.NODE_ENV === "production") return haveSettings ? { mode: "database", reason: "automatic: production with Supabase settings present" } : { mode: "memory", reason: "production without NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY" };
  return { mode: "memory", reason: "not production and RATE_LIMIT_STORE not set" };
}

export async function sharedRateLimit(name: string, address: string, limit: number, windowMs = 60_000, now = Date.now()): Promise<{ ok: boolean; retryAfterSec: number }> {
  const local = rateLimit(`${name}:ip:${address}`, limit, windowMs, now);
  if (!local.ok) return local;
  const st = sharedStoreStatus();
  if (st.mode !== "database") {
    if (!warned && (process.env.NODE_ENV === "production" || process.env.RATE_LIMIT_STORE === "database")) {
      warned = true;
      console.warn(JSON.stringify({ ts: new Date().toISOString(), warn: "shared_rate_limit_off", reason: st.reason, effect: "address limits are counted per server instance only" }));
    }
    return local;
  }
  if (now < pausedUntil) return local;
  const svc = serviceClient();
  if (!svc) return local;
  const scope = name.toLowerCase().replace(/[^a-z0-9]+/g, ":").replace(/^:|:$/g, "").slice(0, 64);
  // Keyed with a server secret: the table cannot be turned back into a list of addresses by hashing every address.
  const hash = createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!).update(address).digest("hex");
  try {
    const { data, error } = await svc.rpc("consume_ip_rate_limit", { p_scope: scope, p_key_hash: hash, p_limit: limit, p_window_seconds: Math.ceil(windowMs / 1000) }).abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw error;
    const v = data as { allowed: boolean; retry_after: number };
    return { ok: v.allowed, retryAfterSec: v.retry_after };
  } catch (e) {
    pausedUntil = now + PAUSE_MS;
    console.warn(JSON.stringify({ ts: new Date().toISOString(), warn: "shared_rate_limit_unavailable", code: (e as { code?: string })?.code ?? null }));
    return local;
  }
}
