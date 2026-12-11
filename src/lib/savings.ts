/** The /for-offices estimator: only the visitor's own numbers, one sum, no hidden assumption. */
export interface SavingsInput { reports: string; minutesNow: string; minutesWith: string; hourCost: string }
export interface Savings { hours: number; bdt: number | null }

const num = (s: string) => {
  const t = s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).replace(/,/g, "").trim();
  const n = t === "" ? NaN : Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? n : null;
};

/** Hours saved a month, and their value when an hourly cost is given. Null until the first three numbers are filled in. */
export function estimateSavings(i: SavingsInput): Savings | null {
  const reports = num(i.reports), now = num(i.minutesNow), next = num(i.minutesWith);
  if (reports === null || now === null || next === null) return null;
  const hours = Math.round((reports * Math.max(0, now - next)) / 60);
  const cost = num(i.hourCost);
  return { hours, bdt: cost === null || cost === 0 ? null : Math.round(hours * cost) };
}
