import { createHmac } from "node:crypto";
import { rateLimit } from "./rate-limit";
import { serviceClient } from "./supabase/service";

/**
 * The per-address limit, counted in the database so that all server instances share it (SEC-1, migration 0148).
 * Off unless RATE_LIMIT_STORE=database. The in-memory count is always applied first, so a flood on one instance is refused without
 * asking the database; and if the database cannot answer, the in-memory verdict stands rather than refusing everyone.
 */

const TIMEOUT_MS = 800;
/** After a failure the database is left alone for this long, so an outage does not slow every request. */
const PAUSE_MS = 60_000;
let pausedUntil = 0;

export function resetSharedPause() { pausedUntil = 0; }

export async function sharedRateLimit(name: string, address: string, limit: number, windowMs = 60_000, now = Date.now()): Promise<{ ok: boolean; retryAfterSec: number }> {
  const local = rateLimit(`${name}:ip:${address}`, limit, windowMs, now);
  if (!local.ok || process.env.RATE_LIMIT_STORE !== "database" || now < pausedUntil) return local;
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
