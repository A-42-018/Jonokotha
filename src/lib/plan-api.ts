import { api } from "@/lib/api-client";
import type { PaidFeature, PlanKey } from "@/lib/plans";

/** Browser calls for plans and subscriptions (BM-2). The database decides who may read or change them. */
export const SUB_STATUSES = ["trial", "active", "paused", "ended"] as const;
export type SubStatus = (typeof SUB_STATUSES)[number];

export type MyPlan =
  | { assigned: false }
  | { assigned: true; plan: PlanKey; status: SubStatus; starts_on: string; ends_on: string | null; price_bdt: number; addons: PaidFeature[]; features: PaidFeature[] };
export const fetchMyPlan = (constituency: string) => api<MyPlan>(`/office/plan?constituency=${encodeURIComponent(constituency)}`).then((r) => r.data);

export interface Subscription { constituency: string; name_bn: string; name_en: string; plan: PlanKey; status: SubStatus; starts_on: string; ends_on: string | null; price_bdt: number; addons: PaidFeature[]; note: string | null; updated_at: string }
export const fetchSubscriptions = () => api<Subscription[]>("/admin/subscriptions").then((r) => r.data);

export interface SubscriptionInput { constituency: string; plan: PlanKey; status: SubStatus; starts_on: string; ends_on: string; price_bdt: string; addons: PaidFeature[]; note: string }
export const saveSubscription = (i: SubscriptionInput) => api<unknown>("/admin/subscriptions", { method: "PUT", body: {
  constituency: i.constituency.trim(), plan: i.plan, status: i.status, starts_on: i.starts_on,
  ...(i.ends_on ? { ends_on: i.ends_on } : {}), price_bdt: Number(i.price_bdt || 0), addons: i.addons, ...(i.note.trim() ? { note: i.note.trim() } : {}),
} });
export const removeSubscription = (constituency: string) => api<unknown>(`/admin/subscriptions/${encodeURIComponent(constituency)}`, { method: "DELETE" });
