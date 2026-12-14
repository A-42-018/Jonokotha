/**
 * The access window of /docs: times are typed and shown in Bangladesh time (UTC+6, no daylight saving), stored as instants. Pure, so
 * the admin screen and the server use the same arithmetic. Whether the page is open is decided in the database (docs_is_open()).
 */
export const DURATION_UNITS = { hours: 3_600_000, days: 86_400_000 } as const;
export type DurationUnit = keyof typeof DURATION_UNITS;
const OFFSET_MS = 6 * 3_600_000;

/** The value of a datetime-local field showing this instant in Bangladesh time; "" for none. */
export function toDhakaInput(iso: string | null | undefined): string {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? "" : new Date(t + OFFSET_MS).toISOString().slice(0, 16);
}

/** The instant a datetime-local value means when read as Bangladesh time; null for empty or unreadable. */
export function fromDhakaInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const t = Date.parse(`${value}:00+06:00`);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

/** End of a window that lasts `amount` units from its start, or from now when it has no start. */
export function endAfter(startsAt: string | null, amount: number, unit: DurationUnit, now: Date = new Date()): string {
  return new Date((startsAt ? Date.parse(startsAt) : now.getTime()) + amount * DURATION_UNITS[unit]).toISOString();
}
