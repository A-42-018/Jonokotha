import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { cache } from "react";
import { actorFromRows, fetchActorRows, type Actor } from "../auth";

/**
 * Server-side client for the signed-in user. When a request id is given it is sent to the database as
 * x-jk-request-id, so audit_logs rows written by triggers carry the same id as the API log line.
 */
export async function supabaseServer(requestId?: string) {
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    ...(requestId ? { global: { headers: { "x-jk-request-id": requestId } } } : {}),
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        try { list.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch { /* called from a Server Component; proxy refreshes the session */ }
      },
    },
  });
}

/** Platform role as the frontend sees it (profiles.role; the finer office roles live in `actor`). */
export type Role = "citizen" | "staff" | "admin";

export type SessionUser = { id: string; email?: string; user_metadata?: Record<string, unknown> | null };
type Sb = Awaited<ReturnType<typeof supabaseServer>>;

/**
 * Who is signed in, for pages and the layout. `proxy.ts` already ran `getUser()` (server-verified, refreshes the cookie) for this very request,
 * so the render reads the verified token's claims instead of asking the auth server a second time. With asymmetric signing keys that check is local;
 * otherwise the client falls back to `getUser()` itself. API handlers (a request id given) keep the full `getUser()`.
 */
async function claimsUser(sb: Sb): Promise<SessionUser | null> {
  const { data } = await sb.auth.getClaims();
  if (data?.claims?.sub) {
    // user_metadata (name and profile photo from Google or Facebook) is in the token too; the header uses it for the account button.
    const meta = data.claims.user_metadata;
    return { id: data.claims.sub, email: typeof data.claims.email === "string" ? data.claims.email : undefined, user_metadata: meta && typeof meta === "object" ? (meta as Record<string, unknown>) : null };
  }
  return null;
}

async function build<U extends SessionUser>(sb: Sb, user: U | null, early?: ReturnType<typeof fetchActorRows>) {
  if (!user) { early?.catch(() => null); return { sb, user: null, role: null, isStaff: false, actor: null as Actor | null }; }
  // One read of the profile and the memberships (in parallel) serves both the role and the actor.
  // `early` is the same read already started for this very person (see currentUser below); a different person's rows are never used.
  const rows = await (early ?? fetchActorRows(sb, user.id));
  const r = rows.profile?.role;
  const role: Role = r === "admin" ? "admin" : r === "staff" ? "staff" : "citizen";
  const isStaff = role !== "citizen";
  // Office scopes and roles come from the database for this session user, never from the request.
  let aal: Actor["aal"] = "aal1";
  if (isStaff) {
    const { data: lvl } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (lvl?.currentLevel === "aal2") aal = "aal2";
  }
  return { sb, user, role, isStaff, actor: actorFromRows(user.id, aal, rows) };
}

// The root layout and the page (through its guard) both ask who is signed in. cache() makes that one lookup per server render
// instead of two; outside a render (route handlers) it simply calls through.
// Who the session cookie says is signed in, and a client for the database, with no read of the profile. A page that only needs "signed in or not"
// and runs queries as that person (row-level security does the filtering) can start those queries at once, instead of waiting for the role lookup
// that `currentUser()` adds (one more trip to the database).
const sessionOnce = cache(async () => { const sb = await supabaseServer(); return { sb, user: await claimsUser(sb) }; });
export const sessionUser = () => sessionOnce();
const currentUserOnce = cache(async () => { const { sb, user } = await sessionOnce(); return build(sb, user); });

export type CurrentUser = Awaited<ReturnType<typeof currentUserOnce>>;
export function currentUser(): Promise<CurrentUser>;
export function currentUser(requestId: string, opts?: { verifyWithServer?: boolean }): ReturnType<typeof build<User>>;
/**
 * API handlers (a request id given) ask the auth server who is signed in (`getUser()`), which costs a trip to the database region. A handler that
 * only reads may pass `verifyWithServer: false`: the token's signature and expiry are then checked here with the project's public key
 * (`getClaims()`), exactly as pages do. What such a read may see is still decided by the database (RLS runs on the same token), and the
 * person's role is still read from the database, so nothing a signed token does not already allow becomes possible. Writes keep the full check.
 */
export async function currentUser(requestId?: string, opts: { verifyWithServer?: boolean } = {}) {
  if (!requestId) return currentUserOnce();
  const sb = await supabaseServer(requestId);
  if (opts.verifyWithServer === false) return build(sb, (await claimsUser(sb)) as unknown as User | null);
  // The full check (a trip to the auth server) and the read of the person's roles do not depend on each other, but the roles are looked up by
  // person, so the token is read locally first to know whom to look up. The rows are used only when the server confirms that same person.
  const claimed = await claimsUser(sb).catch(() => null);
  const early = claimed ? fetchActorRows(sb, claimed.id) : undefined;
  early?.catch(() => null);   // a failure is reported where the rows are awaited; until then it must not count as unhandled
  const user = (await sb.auth.getUser()).data.user;
  return build(sb, user, user && claimed && user.id === claimed.id ? early : undefined);
}
