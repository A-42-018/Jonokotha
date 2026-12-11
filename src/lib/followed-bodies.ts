import type { SupabaseClient } from "@supabase/supabase-js";

/** Names of followed government bodies. The base table is not readable by citizens, so the public view of verified bodies is asked. */
export async function followedBodies(sb: SupabaseClient, ids: (string | null | undefined)[]): Promise<Map<string, { slug: string; name: { bn: string; en: string } }>> {
  const wanted = [...new Set(ids.filter((x): x is string => !!x))];
  if (!wanted.length) return new Map();
  const { data, error } = await sb.from("public_gov_bodies").select("id,slug,name_bn,name_en").in("id", wanted);
  if (error) return new Map();
  return new Map((data as { id: string; slug: string; name_bn: string; name_en: string }[]).map((b) => [b.id, { slug: b.slug, name: { bn: b.name_bn, en: b.name_en } }]));
}
