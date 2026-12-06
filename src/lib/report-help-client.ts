import { api } from "@/lib/api-client";
import { fillNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";

export interface ReplyTarget { ack_hours: number; update_hours: number }
export interface SimilarItem { ref: string; title: string; area: string; category: string; affected_count: number; filed_on: string }

/** The office's configured target, or `null` when the office has set none. Throws when the call fails (the card then says it cannot show it). */
export const fetchReplyTarget = (constituency: string, category: string) =>
  api<{ target: ReplyTarget | null }>(`/report-help/reply-target?constituency=${encodeURIComponent(constituency)}&category=${encodeURIComponent(category)}`).then((r) => r.data.target);

/** The point is rounded to about 100 m before it leaves the phone: the search needs no more, and the exact pin stays out of the URL. */
export const roundPoint = (v: number) => Math.round(v * 1000) / 1000;
export const fetchSimilar = (lat: number, lng: number, category: string) =>
  api<{ items: SimilarItem[] }>(`/report-help/similar?lat=${roundPoint(lat)}&lng=${roundPoint(lng)}&category=${encodeURIComponent(category)}`).then((r) => r.data.items);

/** "about 3 days" style text. Under two days it is hours, otherwise whole days (rounded up). Never a clock time or a date. */
export function timeLabel(t: Dict, lang: Lang, hours: number): string {
  if (hours < 48) return fillNum(hours === 1 ? t.rfHourOne : t.rfHourMany, { n: Math.max(1, Math.round(hours)) }, lang);
  const days = Math.ceil(hours / 24);
  return fillNum(days === 1 ? t.rfDayOne : t.rfDayMany, { n: days }, lang);
}

export const helpKeys = (category: string) => [1, 2, 3].map((n) => `rfH_${category}_${n}` as keyof Dict);
