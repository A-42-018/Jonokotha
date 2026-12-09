import { z } from "zod";
import { flagState } from "./capabilities";
import type { Tool } from "./mcp";
import { NOTICE_KINDS } from "./notice-rules";

/**
 * The three notice tools of the public MCP server (NT-N2). Like the rest of that server they read only public views with the anonymous role. While the
 * matching server flag is off they say so instead of answering with data.
 */
const SLUG = z.string().max(80).regex(/^[a-z0-9-]+$/);
const SEAT = z.string().max(20).regex(/^(demo-\d{1,3}|bd-\d{3})$/);
const words = (q: string) => q.replace(/[^\p{L}\p{M}\p{N}\s./-]/gu, " ").replace(/\s+/g, " ").trim();
const OFF = { available: false, note: "This part of the service is not switched on." };
const LIST = "ref,kind,title_bn,title_en,summary_bn,summary_en,issuer_slug,issuer_name_bn,issuer_name_en,published_at,closes_at,state_label,source_url,is_demo";

export const noticeTools: Tool[] = [
  { name: "government_notices", description: "Published notices of verified government bodies, newest first, each with its official source link. state_label says active, closed, corrected or withdrawn. Sample notices are flagged is_demo.",
    schema: z.strictObject({ query: z.string().max(100).optional(), kind: z.enum(NOTICE_KINDS).optional(), body: SLUG.optional(), open_only: z.boolean().optional(), limit: z.number().int().min(1).max(20).default(10) }),
    async run(sb, a: { query?: string; kind?: string; body?: string; open_only?: boolean; limit: number }) {
      if ((await flagState(sb, "gov_notices"))?.enabled === false) return OFF;
      let q = sb.from("public_notices").select(LIST).order("published_at", { ascending: false }).limit(a.limit);
      if (a.kind) q = q.eq("kind", a.kind);
      if (a.body) q = q.eq("issuer_slug", a.body);
      if (a.open_only) q = q.eq("state_label", "active");
      const text = a.query ? words(a.query) : "";
      if (text) q = q.or(`title_bn.ilike."%${text}%",title_en.ilike."%${text}%"`);
      const { data, error } = await q; if (error) throw error; return data ?? [];
    } },
  { name: "area_notice_board", description: "What is posted for one parliamentary constituency: government notices (including national ones), the MP office's announcements and alerts, and events.",
    schema: z.strictObject({ constituency: SEAT, limit: z.number().int().min(1).max(20).default(10) }),
    async run(sb, a: { constituency: string; limit: number }) {
      if ((await flagState(sb, "gov_notices"))?.enabled === false) return OFF;
      const { data, error } = await sb.rpc("public_area_board", { p_constituency: a.constituency, p_limit: a.limit }); if (error) throw error; return data ?? [];
    } },
  { name: "government_directory", description: "Verified government bodies with their official sources. With `body`, that one body and its published current office holders.",
    schema: z.strictObject({ query: z.string().max(100).optional(), body: SLUG.optional(), limit: z.number().int().min(1).max(50).default(20) }),
    async run(sb, a: { query?: string; body?: string; limit: number }) {
      if ((await flagState(sb, "gov_directory"))?.enabled === false) return OFF;
      let q = sb.from("public_gov_bodies").select("slug,kind,level,parent_slug,name_bn,name_en,website_url,source_url,source_checked_at,is_demo").order("slug").limit(a.limit);
      if (a.body) q = q.eq("slug", a.body);
      const text = a.query ? words(a.query) : "";
      if (text) q = q.or(`name_en.ilike."%${text}%",name_bn.ilike."%${text}%"`);
      const { data, error } = await q; if (error) throw error;
      if (!a.body) return data ?? [];
      const holders = await sb.from("public_gov_office_holders").select("title,name_bn,name_en,term_start,source_url,source_checked_at,is_demo").eq("body_slug", a.body).eq("status", "published").limit(50);
      if (holders.error) throw holders.error;
      return { body: data?.[0] ?? null, office_holders: holders.data ?? [] };
    } },
];
