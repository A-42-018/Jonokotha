import { currentUser } from "@/lib/supabase/server";
import type { Who } from "@/lib/landing";

/** The roles of the signed-in account as the database holds them (profiles.role and active office_members), or null when signed out. */
export async function currentWho(): Promise<Who | null> {
  const cu = await currentUser();
  if (!cu.user) return null;
  // A suspended or missing profile has no actor: it lands as a plain citizen, and the page guards still refuse what it may not open.
  return { platformRole: cu.actor?.role ?? "citizen", offices: cu.actor?.offices.map((o) => o.officeRole) ?? [], ...(cu.actor?.gov?.length ? { publisher: true } : {}) };
}
