/** The parts of a signed-in user this needs: the full Supabase user, or the lighter session user (id and email from the token) that pages get. */
type Who = { email?: string | null; phone?: string | null; user_metadata?: Record<string, unknown> | null };

/**
 * What to show for a signed-in account, or null when signed out.
 * A Facebook account may come without an email, so fall back to its name, then its phone, then the given word ("Account").
 */
export function accountLabel(user: Who | null | undefined, fallback: string): string | null {
  if (!user) return null;
  const meta = user.user_metadata ?? {};
  const name = typeof meta.full_name === "string" ? meta.full_name : typeof meta.name === "string" ? meta.name : "";
  return user.email || name.trim() || user.phone || fallback;
}

/** Hosts the Google and Facebook sign-ins serve profile photos from. Also listed in img-src in src/lib/csp.ts. */
export const AVATAR_HOSTS = ["https://lh3.googleusercontent.com", "https://platform-lookaside.fbsbx.com", "https://graph.facebook.com"];
/** Facebook photo links redirect to its image CDN, which img-src must also allow (a redirect is checked against the policy too). */
export const AVATAR_CSP = [...AVATAR_HOSTS, "https://*.fbcdn.net"];

/** The account's own profile photo from its sign-in provider, or null. Only https URLs on the known provider hosts are used. */
export function accountAvatar(user: Who | null | undefined): string | null {
  const meta = user?.user_metadata ?? {};
  const url = typeof meta.avatar_url === "string" ? meta.avatar_url : typeof meta.picture === "string" ? meta.picture : "";
  try { return url && AVATAR_HOSTS.includes(new URL(url).origin) ? url : null; } catch { return null; }
}
