import { api } from "@/lib/api-client";
import { PLAN_KEYS } from "@/lib/plans";

/** The "request a pilot" form and the admin list of what arrived. Safe for the browser; the server checks everything again. */
export const BUYER_TYPES = [...PLAN_KEYS, "ngo", "other"] as const;
export type BuyerType = (typeof BUYER_TYPES)[number];
export const REQUEST_STATUSES = ["new", "contacted", "closed"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export interface PilotRequestInput { organisation: string; buyer_type: BuyerType | ""; area: string; contact_name: string; contact: string; message: string; consent: boolean; website: string }
export const EMPTY_REQUEST: PilotRequestInput = { organisation: "", buyer_type: "", area: "", contact_name: "", contact: "", message: "", consent: false, website: "" };

const latinDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
/** An email address, or a phone number of 7 to 15 digits written any common way (Bangla digits too). */
export function isContact(value: string): boolean {
  const s = value.trim();
  if (s.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  return /^\+?\d{7,15}$/.test(latinDigits(s).replace(/[\s().-]/g, ""));
}

export type RequestProblem = "need" | "contact" | "consent";
export function checkPilotRequest(i: PilotRequestInput): Partial<Record<"organisation" | "buyer_type" | "contact_name" | "contact" | "consent", RequestProblem>> {
  const p: ReturnType<typeof checkPilotRequest> = {};
  if (i.organisation.trim().length < 2) p.organisation = "need";
  if (!i.buyer_type) p.buyer_type = "need";
  if (i.contact_name.trim().length < 2) p.contact_name = "need";
  if (!i.contact.trim()) p.contact = "need";
  else if (!isContact(i.contact)) p.contact = "contact";
  if (!i.consent) p.consent = "consent";
  return p;
}

export function sendPilotRequest(i: PilotRequestInput, lang: "bn" | "en") {
  const text = (s: string) => s.trim() || undefined;
  return api<{ received: boolean }>("/pilot-requests", { body: {
    organisation: i.organisation.trim(), buyer_type: i.buyer_type, area: text(i.area), contact_name: i.contact_name.trim(),
    contact: i.contact.trim(), message: text(i.message), consent: i.consent, lang, website: text(i.website),
  } });
}

export interface PilotRequestRow { id: string; created_at: string; organisation: string; buyer_type: BuyerType; area: string | null; contact_name: string; contact: string; message: string | null; lang: "bn" | "en"; status: RequestStatus }
export const fetchPilotRequests = () => api<PilotRequestRow[]>("/admin/pilot-requests").then((r) => r.data);
export const setRequestStatus = (id: string, status: RequestStatus) => api<unknown>(`/admin/pilot-requests/${encodeURIComponent(id)}`, { body: { status } });
export const removeRequest = (id: string) => api<unknown>(`/admin/pilot-requests/${encodeURIComponent(id)}`, { method: "DELETE" });
