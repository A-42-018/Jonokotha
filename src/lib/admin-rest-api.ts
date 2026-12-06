import { api } from "@/lib/api-client";
import { isHttpUrl } from "@/lib/admin-console-api";

// Browser calls for the last admin panels of WP 16 (b): area records, system health detail, knowledge sources, demo data.
// The routes and database functions already exist (migration 0031) and audit every write; the checks here only save a round trip.

// ---- Area records: search (public), then POST /admin/constituencies/{key} ----
export interface AreaRow { key: string; name_bn: string; name_en: string; district: string | null; is_demo: boolean }
export const searchAreaRecords = (q: string) => api<AreaRow[]>(`/constituencies/search?q=${encodeURIComponent(q.trim())}`).then((r) => r.data);
export const AREA_SEARCH_MIN = 2;
export interface AreaEdit { name_bn: string; name_en: string; district: string; is_active?: boolean }
export const saveArea = (key: string, e: AreaEdit) => api<unknown>(`/admin/constituencies/${encodeURIComponent(key)}`, {
  body: { ...(e.name_bn.trim() ? { name_bn: e.name_bn.trim() } : {}), ...(e.name_en.trim() ? { name_en: e.name_en.trim() } : {}), ...(e.district.trim() ? { district: e.district.trim() } : {}), ...(e.is_active === undefined ? {} : { is_active: e.is_active }) },
});

// ---- System health: GET /admin/system-health ----
export interface HealthCheck { ok: boolean; detail?: string }
export interface SystemHealth { ok: boolean; checked_at: string; checks: Record<string, HealthCheck> }
export const fetchSystemHealth = () => api<SystemHealth>("/admin/system-health").then((r) => r.data);

// ---- Knowledge sources: GET/POST /admin/knowledge-sources ----
export interface KnowledgeSource { id: string; name: string; url: string; license_or_terms: string; collection_method: string; fetched_at: string | null; status: string; is_demo: boolean }
export const fetchKnowledgeSources = () => api<KnowledgeSource[]>("/admin/knowledge-sources").then((r) => r.data);
export const METHODS = ["manual", "file", "api", "scrape"] as const;
export type SourceProblem = "name" | "url" | "license";
/** A source needs a name, a link and its licence or terms (the database rule of admin_manage_knowledge_source). */
export function checkSource(i: { name: string; url: string; license: string }): SourceProblem[] {
  const p: SourceProblem[] = [];
  if (i.name.trim().length < 3) p.push("name");
  if (!isHttpUrl(i.url)) p.push("url");
  if (i.license.trim().length < 2) p.push("license");
  return p;
}
export const addSource = (i: { name: string; url: string; license: string; method: string }) =>
  api<unknown>("/admin/knowledge-sources", { body: { action: "add", name: i.name.trim(), url: i.url.trim(), license: i.license.trim(), method: i.method } });
export const sourceAction = (action: "refresh" | "retire", id: string) => api<unknown>("/admin/knowledge-sources", { body: { action, id } });

// ---- Demo data: POST /admin/demo-data {action}; the server refuses it in production ----
export const demoAction = (action: "load" | "reset") => api<Record<string, unknown>>("/admin/demo-data", { body: { action } }).then((r) => r.data);
