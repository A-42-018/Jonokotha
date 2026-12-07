import type { User } from "@supabase/supabase-js";

/**
 * What to show for a signed-in account, or null when signed out.
 * A Facebook account may come without an email, so fall back to its name, then its phone, then the given word ("Account").
 */
export function accountLabel(user: User | null | undefined, fallback: string): string | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as { full_name?: unknown; name?: unknown };
  const name = typeof meta.full_name === "string" ? meta.full_name : typeof meta.name === "string" ? meta.name : "";
  return user.email || name.trim() || user.phone || fallback;
}
