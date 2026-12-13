import { api } from "@/lib/api-client";

// Browser calls of the engineer office setup screen (/admin/engineer-offices). Invitations are accepted on the existing /join/[token] page.
const enc = encodeURIComponent;
export interface Area { key: string; name_bn: string; name_en: string }
export interface EngineerAccount { id: string; name: string | null; status: "active" | "suspended"; since: string; area: Area | null }
export interface EngineerInvite { id: string; email: string; expires_at: string; area: Area | null }
export interface AgencyRow {
  id: string; key: string; name_bn: string; name_en: string; categories: string[]; source: string; url: string | null; checked_at: string | null; executes_work: boolean;
  accounts: EngineerAccount[]; invitations: EngineerInvite[];
}
export interface Setup { enabled: boolean; areas: Area[]; agencies: AgencyRow[] }
export interface NewOffice { key: string; name_bn: string; name_en: string; categories: string[]; source: string; checked_at: string; contact_channel?: string }
export interface Invitation { id: string; expires_at: string; invite_token: string; emailed: boolean }

export const fetchSetup = () => api<Setup>("/admin/engineer-offices").then((r) => r.data);
export const setEngineerOffice = (key: string, executes_work: boolean) => api<unknown>("/admin/engineer-offices", { body: { key, executes_work } });
export const addEngineerOffice = (o: NewOffice) => api<unknown>("/admin/agencies", { body: { ...o, executes_work: true } });
export const inviteEngineer = (email: string, constituency: string, agency_id: string) =>
  api<Invitation>("/office/invitations", { body: { email: email.trim(), constituency, role: "agency_liaison", agency_id } }).then((r) => r.data);
export const cancelInvitation = (id: string) => api<unknown>(`/office/invitations/${enc(id)}/revoke`, { method: "POST" });
export const setEngineerStatus = (id: string, status: "active" | "suspended", reason: string) => api<unknown>(`/office/staff/${enc(id)}/status`, { body: { status, reason: reason.trim() } });

/** The directory key of a new office, from its English name. Empty when the name has no English letters. */
export const officeKey = (nameEn: string) => {
  const slug = nameEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 56).replace(/-+$/, "");
  return slug ? `ag-${slug}` : "";
};
