import { api } from "@/lib/api-client";
import type { BodyStatus, CategoryBasis, GovKind, GovLevel, HolderStatus, HolderTitle } from "@/lib/gov-rules";

/** Browser client of the admin routes under /api/v1/admin/gov (NT-G1). Every write is audited on the server; the two-person rule is the server's. */
const q = encodeURIComponent;
const qs = (o: Record<string, string | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
};

export interface AdminBody {
  id: string; slug: string; country_code: string; kind: GovKind; level: GovLevel; parent_id: string | null; admin_unit_id: string | null; name_bn: string; name_en: string; short_name: string | null;
  website_url: string | null; notice_board_url: string | null; official_domains: string[]; source_url: string | null; source_checked_at: string | null; status: BodyStatus;
  review_note: string | null; is_demo: boolean; created_by_me: boolean;
}
export interface AdminHolder {
  id: string; name_bn: string; name_en: string; title: HolderTitle; portfolio_note: string | null; term_start: string; term_end: string | null; source_url: string; source_checked_at: string;
  status: HolderStatus; withdraw_reason: string | null; is_demo: boolean; created_by_me: boolean; body: { slug: string; name_bn: string; name_en: string; status: BodyStatus };
}
export interface CategoryEntry { category: string; basis: CategoryBasis; note: string | null; body: { slug: string; name_bn: string; name_en: string } }
export interface Category { slug: string; name_bn: string; name_en: string }

export interface BodyInput {
  slug: string; kind: string; level: string; name_bn: string; name_en: string; parent_slug?: string | null; admin_unit_code?: string | null; short_name?: string | null;
  website_url?: string | null; notice_board_url?: string | null; official_domains?: string[]; source_url?: string | null; source_checked_at?: string | null;
}
export interface HolderInput { id?: string; body_slug: string; name_bn: string; name_en: string; title: string; portfolio_note?: string | null; term_start: string; source_url: string; source_checked_at: string }

export const fetchAdminBodies = (f: { status?: string; q?: string } = {}) => api<AdminBody[]>(`/admin/gov/bodies${qs({ status: f.status, q: f.q, limit: "200" })}`).then((r) => r.data);
export const saveBody = (b: BodyInput) => api<{ slug: string; action: string; status: string }>("/admin/gov/bodies", { body: b }).then((r) => r.data);
export const decideBody = (slug: string, decision: "verify" | "reject" | "deactivate" | "reactivate", note?: string) =>
  api<{ slug: string; status: string }>(`/admin/gov/bodies/${q(slug)}/verify`, { body: { decision, ...(note ? { note } : {}) } }).then((r) => r.data);

export const fetchAdminHolders = (status?: string) => api<AdminHolder[]>(`/admin/gov/office-holders${qs({ status })}`).then((r) => r.data);
export const saveHolder = (h: HolderInput) => api<{ id: string; status: string }>("/admin/gov/office-holders", { body: h }).then((r) => r.data);
export const publishHolder = (id: string) => api<unknown>(`/admin/gov/office-holders/${q(id)}/publish`, { body: {} });
export const endHolderTerm = (id: string, term_end: string) => api<unknown>(`/admin/gov/office-holders/${q(id)}/end`, { body: { term_end } });
export const withdrawHolder = (id: string, reason: string) => api<unknown>(`/admin/gov/office-holders/${q(id)}/withdraw`, { body: { reason } });

export const fetchCategoryMap = () => api<{ categories: Category[]; map: CategoryEntry[] }>("/admin/gov/category-map").then((r) => r.data);
export const setCategoryBody = (b: { category: string; body_slug: string; basis?: string; note?: string; remove?: boolean }) => api<unknown>("/admin/gov/category-map", { body: b });
export const linkAgency = (agency: string, body_slug: string | null) => api<unknown>("/admin/gov/agency-link", { body: { agency, body_slug } });
