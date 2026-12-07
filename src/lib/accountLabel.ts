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
