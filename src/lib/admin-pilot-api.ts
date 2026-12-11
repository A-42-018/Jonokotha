import { api } from "@/lib/api-client";
import { isIsoDate } from "@/lib/admin-console-api";

// Pilot, cost and KPI screens (WP 16 c). Every number shown comes from the server; when there is none, the screen says so.
// Routes: GET /admin/pilot, POST /admin/pilot/sites, PUT /admin/pilot/budget, POST /admin/pilot/costs, GET /admin/kpi-baselines, POST .../publish, POST .../withdraw.

export const SITE_STATUSES = ["planning", "onboarding", "live", "paused", "ended"] as const;
export type SiteStatus = (typeof SITE_STATUSES)[number];
export const LINES = ["hosting_app", "hosting_database", "ai_inference", "speech", "email_sms", "support", "moderation", "security_testing", "other"] as const;
export type CostLine = (typeof LINES)[number];

export interface PilotSite { constituency: string | null; status: SiteStatus; categories: string[]; support_contact: string | null; escalation_contact: string | null; office_verified_at: string | null; starts_on: string | null; ends_on: string | null; notes: string | null }
export interface BudgetLine { line: string; monthly_budget_usd: number; basis: string }
export interface CostReportLine { line: string; budget_usd: number; actual_usd: number; variance_usd: number; over_budget: boolean }
export interface CostReport { month: string; generated_at: string; active_pilot_sites: number; lines: CostReportLine[]; total_budget_usd: number; total_actual_usd: number; actual_per_site_usd: number | null; unbudgeted_lines: string[] }
export interface PilotData { sites: PilotSite[]; budget: BudgetLine[]; cost_report: CostReport }
export const fetchPilot = (month: string) => api<PilotData>(`/admin/pilot${month ? `?month=${encodeURIComponent(month)}` : ""}`).then((r) => r.data);

export interface SiteInput { constituency: string; status: SiteStatus; categories: string[]; support: string; escalation: string; verified: string; starts: string; notes: string }
export type SiteProblem = "area" | "verified" | "starts" | "live";
const AREA_KEY = /^[a-z0-9][a-z0-9-]{1,60}$/;
/** The database refuses a "live" site without a verified office, a support and escalation contact and at least one category; this only saves a round trip. */
export function checkSite(i: SiteInput): SiteProblem[] {
  const p: SiteProblem[] = [];
  if (!AREA_KEY.test(i.constituency.trim())) p.push("area");
  if (i.verified.trim() && !isIsoDate(i.verified)) p.push("verified");
  if (i.starts.trim() && !isIsoDate(i.starts)) p.push("starts");
  if (i.status === "live" && (!i.verified.trim() || !i.support.trim() || !i.escalation.trim() || i.categories.length === 0)) p.push("live");
  return p;
}
export const saveSite = (i: SiteInput) => api<unknown>("/admin/pilot/sites", { body: {
  constituency: i.constituency.trim(), status: i.status, categories: i.categories,
  ...(i.support.trim() ? { support_contact: i.support.trim() } : {}), ...(i.escalation.trim() ? { escalation_contact: i.escalation.trim() } : {}),
  ...(i.verified.trim() ? { office_verified_at: i.verified.trim() } : {}), ...(i.starts.trim() ? { starts_on: i.starts.trim() } : {}), ...(i.notes.trim() ? { notes: i.notes.trim() } : {}),
} });

export type MoneyProblem = "amount" | "basis" | "month";
const num = (s: string) => (s.trim() === "" ? NaN : Number(s));
export function checkBudget(i: { amount: string; basis: string }): MoneyProblem[] {
  const a = num(i.amount), p: MoneyProblem[] = [];
  if (!Number.isFinite(a) || a < 0 || a > 1_000_000) p.push("amount");
  if (i.basis.trim().length < 5) p.push("basis");
  return p;
}
export const saveBudget = (line: string, amount: string, basis: string) => api<unknown>("/admin/pilot/budget", { method: "PUT", body: { line, monthly_budget_usd: Number(amount), basis: basis.trim() } });
export function checkCost(i: { month: string; amount: string }): MoneyProblem[] {
  const a = num(i.amount), p: MoneyProblem[] = [];
  if (!Number.isFinite(a) || a < 0 || a > 1_000_000) p.push("amount");
  if (!isIsoDate(i.month)) p.push("month");
  return p;
}
export const saveCost = (i: { month: string; line: string; amount: string; note: string; ref: string }) => api<unknown>("/admin/pilot/costs", { body: {
  month: i.month.trim(), line: i.line, amount_usd: Number(i.amount), ...(i.note.trim() ? { note: i.note.trim() } : {}), ...(i.ref.trim() ? { source_ref: i.ref.trim() } : {}),
} });

export interface KpiRow { metric_key: string; value: number | null; n: number | null; suppressed: boolean; period_start: string; period_end: string; definition: string; method: string; source: string; status: "draft" | "published" | "withdrawn"; published_at: string | null }
export const fetchKpiBaselines = (area: string) => api<KpiRow[]>(`/admin/kpi-baselines?constituency=${encodeURIComponent(area.trim())}`).then((r) => r.data);
export const publishKpi = (area: string, end: string) => api<unknown>("/admin/kpi-baselines/publish", { body: { constituency: area.trim(), period_end: end } });
export const withdrawKpi = (area: string, end: string, reason: string) => api<unknown>("/admin/kpi-baselines/withdraw", { body: { constituency: area.trim(), period_end: end, reason: reason.trim() } });
export const kpiAreaOk = (s: string) => AREA_KEY.test(s.trim());

/** A value measured by hand (a study, a survey), entered as a draft. Nothing is public until an admin publishes it. Route: POST /admin/kpi-baselines/manual. */
export const MANUAL_METRICS = ["accessibility_task_completion_pct", "copilot_time_study_with_minutes", "copilot_time_study_without_minutes", "citizen_satisfaction_pct", "report_completion_rate_pct"] as const;
export type ManualMetric = (typeof MANUAL_METRICS)[number];
export type ManualProblem = "area" | "value" | "n" | "method" | "definition" | "dates";
export interface ManualKpiInput { area: string; metric: ManualMetric; value: string; n: string; method: string; definition: string; start: string; end: string }
/** The same limits as the route and the database; a percentage cannot pass 100. */
export function checkManualKpi(i: ManualKpiInput): ManualProblem[] {
  const p: ManualProblem[] = [], v = num(i.value), n = num(i.n);
  if (!AREA_KEY.test(i.area.trim())) p.push("area");
  if (!Number.isFinite(v) || v < 0 || v > (i.metric.endsWith("_pct") ? 100 : 100000)) p.push("value");
  if (!Number.isInteger(n) || n < 1 || n > 1_000_000) p.push("n");
  if (i.method.trim().length < 10 || i.method.trim().length > 600) p.push("method");
  if (i.definition.trim().length < 10 || i.definition.trim().length > 600) p.push("definition");
  if (!isIsoDate(i.start) || !isIsoDate(i.end) || i.start.trim() > i.end.trim()) p.push("dates");
  return p;
}
export const saveManualKpi = (i: ManualKpiInput) => api<{ id: string; suppressed: boolean; status: string }>("/admin/kpi-baselines/manual", { body: {
  constituency: i.area.trim(), metric: i.metric, value: Number(i.value), n: Number(i.n), method: i.method.trim(), definition: i.definition.trim(), period_start: i.start.trim(), period_end: i.end.trim(),
} }).then((r) => r.data);
