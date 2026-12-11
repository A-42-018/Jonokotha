import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { handleRpcWith, type RpcReq, type ServerConfig, type Tool } from "./mcp";
import { noticeTools } from "./mcp-notices";

/**
 * Second MCP server: PUBLIC civic data for any AI assistant, no sign-in (src/app/api/mcp/public/route.ts).
 * It reads only what a visitor to the website can already read, through the anonymous Supabase role, so row-level security
 * and the public views decide what exists: no reporter, no staff, no AI fields, no private case text. Tools are read-only.
 * Because there is no caller to audit, it is rate limited per IP instead, and it never uses the service-role key.
 */
const KEY = z.string().max(60).regex(/^[a-z0-9-]+$/);
const REF = z.string().regex(/^[A-Za-z0-9-]{3,40}$/);
const words = (q: string) => q.replace(/[%_,()]/g, " ").trim();

interface BodyRef { slug: string; kind: string; name_bn: string; name_en: string }
/** For each linked body id: the body itself and its ministry (the body when it is one, else the nearest verified ancestor that is). Verified bodies only, at most six levels up. */
export async function bodyLinks(sb: SupabaseClient, ids: string[]): Promise<Map<string, { body: BodyRef; ministry: BodyRef | null }>> {
  const out = new Map<string, { body: BodyRef; ministry: BodyRef | null }>();
  if (!ids.length) return out;
  const cols = "id,slug,kind,name_bn,name_en,parent_slug";
  type Row = BodyRef & { id: string; parent_slug: string | null };
  const first = await sb.from("public_gov_bodies").select(cols).in("id", ids);
  if (first.error) return out;
  const own = (first.data ?? []) as Row[];
  const bySlug = new Map<string, Row>(own.map((r) => [r.slug, r]));
  for (let depth = 0; depth < 6; depth++) {
    const need = [...new Set([...bySlug.values()].map((r) => r.parent_slug).filter((x): x is string => !!x && !bySlug.has(x)))];
    if (!need.length) break;
    const more = await sb.from("public_gov_bodies").select(cols).in("slug", need);
    if (more.error || !(more.data ?? []).length) break;
    for (const r of more.data as Row[]) bySlug.set(r.slug, r);
  }
  const ref = (r: Row): BodyRef => ({ slug: r.slug, kind: r.kind, name_bn: r.name_bn, name_en: r.name_en });
  for (const r of own) {
    let cur: Row | undefined = r; let ministry: BodyRef | null = null;
    for (let i = 0; i < 7 && cur; i++) { if (cur.kind === "ministry") { ministry = ref(cur); break; } cur = cur.parent_slug ? bySlug.get(cur.parent_slug) : undefined; }
    out.set(r.id, { body: ref(r), ministry });
  }
  return out;
}

const tools: Tool[] = [
  { name: "list_categories", description: "The problem categories citizens can report (slug, Bangla and English name).",
    schema: z.strictObject({}),
    async run(sb) {
      const { data, error } = await sb.from("issue_categories").select("slug,name_bn,name_en").eq("is_active", true).order("slug"); if (error) throw error; return data ?? [];
    } },
  { name: "agency_directory", description: "Public agencies with the categories they handle, contact channel, the source of that information and the date it was checked. When the agency is linked to a verified government body, also its body and the ministry above it.",
    schema: z.strictObject({ category: KEY.optional() }),
    async run(sb, a: { category?: string }) {
      const cols = "key,name_bn,name_en,categories,contact_channel,url,source,checked_at";
      const build = (c: string) => { let q = sb.from("agencies").select(c).order("name_en"); if (a.category) q = q.contains("categories", [a.category]); return q; };
      let res = await build(`${cols},gov_body_id`);
      if (res.error) res = await build(cols); // the link column exists only after migration 0302: answer without the ministry rather than fail
      if (res.error) throw res.error;
      const rows = (res.data ?? []) as unknown as ({ gov_body_id?: string | null } & Record<string, unknown>)[];
      const links = await bodyLinks(sb, [...new Set(rows.map((r) => r.gov_body_id).filter((x): x is string => !!x))]);
      return rows.map(({ gov_body_id, ...r }) => ({ ...r, gov_body: (gov_body_id && links.get(gov_body_id)?.body) || null, ministry: (gov_body_id && links.get(gov_body_id)?.ministry) || null }));
    } },
  { name: "helplines", description: "Verified helplines (number, name, purpose) with their official source link and the date the entry must be reviewed again. Only verified entries are listed. In an emergency call 999.",
    schema: z.strictObject({}),
    async run(sb) {
      const { data, error } = await sb.from("public_helplines").select("key,number,name_bn,name_en,purpose_bn,purpose_en,source_url,verified_at,review_due_at,is_demo").order("number"); if (error) throw error; return data ?? [];
    } },
  { name: "search_public_cases", description: "Search publicly visible reports by words or category. Returns reference, title, category, area, status and date. Sample cases are flagged is_demo.",
    schema: z.strictObject({ query: z.string().max(100).optional(), category: KEY.optional(), limit: z.number().int().min(1).max(20).default(10) }),
    async run(sb, a: { query?: string; category?: string; limit: number }) {
      let q = sb.from("public_cases").select("ref,title,category,area,status,created_at,is_demo").order("created_at", { ascending: false }).limit(a.limit);
      if (a.category) q = q.eq("category", a.category);
      if (a.query && words(a.query)) q = q.or(`title.ilike.%${words(a.query)}%,description.ilike.%${words(a.query)}%`);
      const { data, error } = await q; if (error) throw error; return data ?? [];
    } },
  { name: "public_case_status", description: "The public status and timeline of one report by its reference (for example JK-2026-1005): status changes with dates and public notes.",
    schema: z.strictObject({ ref: REF }),
    async run(sb, a: { ref: string }) {
      const { data: c } = await sb.from("public_cases").select("ref,title,category,area,status,status_detail,created_at,is_demo").eq("ref", a.ref).maybeSingle();
      if (!c) return null;
      const { data: ev } = await sb.from("public_case_events").select("status,note,created_at,status_detail").eq("case_ref", a.ref).order("created_at");
      return { ...c, timeline: ev ?? [] };
    } },
];

export const PUBLIC_SERVER: ServerConfig = {
  name: "jonokotha-public", tools: [...tools, ...noticeTools], audit: false,
  instructions: "Public civic data from Jonokotha: categories, the sourced agency directory, verified helplines and publicly visible reports. Read-only. No personal data. Not an emergency service: in danger call 999.",
};

export const handlePublicRpc = (req: RpcReq, sb: SupabaseClient) => handleRpcWith(PUBLIC_SERVER, req, sb, { id: "anonymous" });
export const publicTools = tools;
