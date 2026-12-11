import { BDT_PER_USD, type PlanKey } from "./plans";
import type { SubStatus } from "./plan-api";

/** Usage per office per month (BM-3, migrations 0143 and 0144): the shapes the database returns and the arithmetic done on them. */
export interface Metered { segments: number; cost_usd: number; unpriced: number }
export interface Usage {
  reports: number;
  ai: { runs: number; cost_usd: number; unpriced: number; tokens_in: number; tokens_out: number };
  sms: Metered;
  whatsapp: Metered;
  storage: { added_bytes: number; total_bytes: number; unsized_files: number };
}
export interface StatementPlan { plan: PlanKey; status: SubStatus; price_bdt: number }
export interface OfficeUsage { constituency: string; name_bn: string; name_en: string; plan: StatementPlan | null; usage: Usage }
export type Statement = OfficeUsage & { month: string };
export interface AllUsage { month: string; offices: OfficeUsage[] }

/** The monthly fee that applies: only an active plan is charged. A trial, a pause, an ended plan or no plan costs nothing. */
export const monthlyFee = (plan: StatementPlan | null): number => (plan?.status === "active" ? plan.price_bdt : 0);

/** What serving this office cost us directly, in taka: AI calls and text messages. Hosting, storage and people's time are not in it. */
export const directCostBdt = (u: Usage): number => Math.round((Number(u.ai.cost_usd) + Number(u.sms.cost_usd) + Number(u.whatsapp.cost_usd)) * BDT_PER_USD);

/** Runs or messages with no recorded price. While there are any, the cost shown is a minimum, not the whole cost. */
export const unpricedCount = (u: Usage): number => u.ai.unpriced + u.sms.unpriced + u.whatsapp.unpriced;

export const marginBdt = (o: OfficeUsage): number => monthlyFee(o.plan) - directCostBdt(o.usage);

export const megabytes = (bytes: number): number => Math.round((Number(bytes) / (1024 * 1024)) * 10) / 10;

/** "2026-12" for the current month in the viewer's own calendar. */
export const thisMonth = (now = new Date()): string => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
