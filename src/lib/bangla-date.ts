/** Bangabda (Bangladesh revised calendar) date, WP 7 slice U5. Pure: no clock access, the caller passes the moment. */
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export const BN_MONTHS = ["বৈশাখ", "জ্যৈষ্ঠ", "আষাঢ়", "শ্রাবণ", "ভাদ্র", "আশ্বিন", "কার্তিক", "অগ্রহায়ণ", "পৌষ", "মাঘ", "ফাল্গুন", "চৈত্র"] as const;
export const BN_WEEKDAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"] as const;
const DAY_MS = 86_400_000;
const DHAKA_OFFSET_MS = 6 * 3_600_000;

export const toBnDigits = (n: number | string) => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export interface BanglaDate { year: number; month: number; day: number; weekday: number }

/** The revised calendar: new year on 14 April; the first five months have 31 days, the rest 30; Falgun has 31 in a Gregorian leap year. */
export function banglaDate(at: Date | number): BanglaDate {
  const dhaka = new Date((typeof at === "number" ? at : at.getTime()) + DHAKA_OFFSET_MS);
  const gy = dhaka.getUTCFullYear();
  const today = Date.UTC(gy, dhaka.getUTCMonth(), dhaka.getUTCDate());
  const startYear = today >= Date.UTC(gy, 3, 14) ? gy : gy - 1;
  let offset = Math.round((today - Date.UTC(startYear, 3, 14)) / DAY_MS);
  const lens = [31, 31, 31, 31, 31, 30, 30, 30, 30, 30, isLeap(startYear + 1) ? 31 : 30, 30];
  let month = 0;
  while (month < 11 && offset >= lens[month]) { offset -= lens[month]; month++; }
  return { year: startYear - 593, month, day: offset + 1, weekday: dhaka.getUTCDay() };
}

/** "রবিবার, ২২ অগ্রহায়ণ ১৪৩৩". */
export function formatBanglaDate(at: Date | number): string {
  const d = banglaDate(at);
  return `${BN_WEEKDAYS[d.weekday]}, ${toBnDigits(d.day)} ${BN_MONTHS[d.month]} ${toBnDigits(d.year)}`;
}
