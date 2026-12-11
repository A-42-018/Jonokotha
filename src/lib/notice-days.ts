import { country } from "./country";

export type DayGroup = "today" | "yesterday" | "week" | "earlier";

/** Which heading a notification sits under, counted in calendar days of the country time zone. `week` is the five days before yesterday. */
export function dayGroup(iso: string, now: number): DayGroup {
  const day = (ms: number) => Date.parse(new Date(ms).toLocaleDateString("en-CA", { timeZone: country().timezone }));
  const days = Math.round((day(now) - day(Date.parse(iso))) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return days < 7 ? "week" : "earlier";
}
