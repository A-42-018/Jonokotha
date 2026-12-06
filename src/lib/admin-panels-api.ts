import { api } from "@/lib/api-client";

// Browser calls for the admin panels finished in WP 16 (b): reply-time targets, categories, feature switches, integrations status.
// The server (database functions, audited) is the judge of every write; the checks here only save a round trip.

export interface SlaRow { id: string; ack_target_hours: number; update_target_hours: number; note: string | null; constituency: string | null; category: string | null }
export const fetchSla = () => api<SlaRow[]>("/admin/sla-policies").then((r) => r.data);
export interface SlaInput { constituency: string; category: string; ack: number; update: number; note: string }
export const ACK_MAX = 720;
export const UPDATE_MAX = 2160;
const AREA_KEY = /^[a-z0-9-]{2,60}$/;
export type SlaProblem = "ack" | "update" | "area";
/** Hours are whole numbers; acknowledgement is 1-720, update 1-2160 (migration 0011). An empty area means every area. */
export function checkSla(i: SlaInput): SlaProblem[] {
  const p: SlaProblem[] = [];
  if (!Number.isInteger(i.ack) || i.ack < 1 || i.ack > ACK_MAX) p.push("ack");
  if (!Number.isInteger(i.update) || i.update < 1 || i.update > UPDATE_MAX) p.push("update");
  if (i.constituency.trim() && !AREA_KEY.test(i.constituency.trim())) p.push("area");
  return p;
}
export const saveSla = (i: SlaInput) => api<unknown>("/admin/sla-policies", { body: {
  ...(i.constituency.trim() ? { constituency: i.constituency.trim() } : {}), ...(i.category ? { category: i.category } : {}),
  ack_target_hours: i.ack, update_target_hours: i.update, ...(i.note.trim() ? { note: i.note.trim() } : {}),
} });

export interface CategoryRow { slug: string; name_bn: string; name_en: string; default_priority: string; is_active: boolean; service_code: string | null; parent: string | null }
export const fetchCategories = () => api<CategoryRow[]>("/categories").then((r) => r.data);
export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export const saveCategory = (c: { slug: string; name_bn: string; name_en: string; parent: string; priority: string; active: boolean }) =>
  api<unknown>("/admin/categories", { body: { slug: c.slug, name_bn: c.name_bn.trim(), name_en: c.name_en.trim(), ...(c.parent ? { parent: c.parent } : {}), default_priority: c.priority, is_active: c.active } });
export const SLUG_RE = /^[a-z][a-z0-9_]{1,39}$/;

export interface FlagRow { key: string; enabled: boolean; data_status: string; description: string | null; updated_at: string }
export const fetchFlags = () => api<FlagRow[]>("/admin/feature-flags").then((r) => r.data);
export const setFlag = (key: string, enabled: boolean) => api<unknown>("/admin/feature-flags", { body: { key, enabled } });

export interface IntegrationRow { provider: string; kind: string | null; enabled: boolean; note: string | null; updated_at: string; key_present: boolean | null }
export const fetchIntegrations = () => api<IntegrationRow[]>("/admin/integrations").then((r) => r.data);

export interface AccountRow { id: string; display_name: string | null; role: string; account_status: string; created_at: string; office_roles: string[] }
export const fetchAccounts = (role: string, status: string) => {
  const q = new URLSearchParams(); if (role) q.set("role", role); if (status) q.set("status", status);
  return api<AccountRow[]>(`/admin/accounts${q.size ? `?${q}` : ""}`).then((r) => r.data);
};

export const ALERT_KINDS = ["auth_failure", "rate_limit", "permission_denied", "csrf_blocked", "upload_rejected"] as const;
export interface AlertEvent { id: string; kind: string; route: string | null; detail: unknown; created_at: string }
export interface AlertFeed { summary: Record<string, number>; events: AlertEvent[] }
export const fetchAlerts = (kind: string, hours: number) => {
  const q = new URLSearchParams({ hours: String(hours) }); if (kind) q.set("kind", kind);
  return api<AlertFeed>(`/admin/security-events?${q}`).then((r) => r.data);
};
