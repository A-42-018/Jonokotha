import type { SupabaseClient } from "@supabase/supabase-js";
import { fromDbError } from "./api";

export interface AreaRep {
  id: string; full_name: string; full_name_bn: string | null; party_name_bn: string | null; photo_path: string | null; role_note: string | null; office_title: string | null;
  party_name: string | null; official_contact: string | null; source_url: string | null; verified_at: string | null; is_sample: boolean;
}

/** Verified, current representatives of several constituencies in ONE query (same fields and rule as /representatives/lookup: verified, not past their end date). */
export async function representativesByKey(sb: SupabaseClient, keys: string[]): Promise<Map<string, AreaRep[]>> {
  const out = new Map<string, AreaRep[]>(keys.map((k) => [k, []]));
  if (!keys.length) return out;
  const { data, error } = await sb.from("representatives")
    .select("id,full_name,full_name_bn,party_name_bn,photo_path,role_note,office_title,party_name,official_contact,source_url,verified_at,is_demo,representative_constituencies!inner(valid_from,valid_to,constituencies!inner(key))")
    .in("representative_constituencies.constituencies.key", keys).eq("verification_status", "verified");
  if (error) throw fromDbError(error);
  const today = new Date().toISOString().slice(0, 10);
  for (const r of data ?? []) {
    const links = (r.representative_constituencies as unknown as { valid_to: string | null; constituencies: { key: string } | { key: string }[] }[]);
    const rep: AreaRep = { id: r.id, full_name: r.full_name, full_name_bn: r.full_name_bn, party_name_bn: r.party_name_bn, photo_path: r.photo_path, role_note: r.role_note, office_title: r.office_title,
      party_name: r.party_name, official_contact: r.official_contact, source_url: r.source_url, verified_at: r.verified_at, is_sample: r.is_demo };
    for (const l of links) {
      if (l.valid_to && l.valid_to < today) continue;
      for (const c of Array.isArray(l.constituencies) ? l.constituencies : [l.constituencies]) if (out.has(c.key) && !out.get(c.key)!.some((x) => x.id === rep.id)) out.get(c.key)!.push(rep);
    }
  }
  return out;
}
