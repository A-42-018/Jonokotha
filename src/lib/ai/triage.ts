/**
 * Explainable triage (WP 4). Two gauges for the office, both from visible rules: HOW SERIOUS the case looks (0 to 100, built from named parts)
 * and HOW SURE the rules are (0 to 100, built from how much evidence the case carries). When the rules are not sure and no danger signal
 * is present, the level is WITHHELD: the office sees the parts but no verdict. A danger signal is never withheld.
 *
 * Rules only, on purpose: it works with no network, costs nothing, every point can be shown to staff, and it can be back-tested on closed cases
 * (shadow mode). The copilot's own confidence, when there is one, can only LOWER "how sure" (never raise it). The result is a suggestion for
 * the office to read; nothing here changes a case or sets its priority.
 *
 * Pure functions, no server imports, so the browser and the eval can use them.
 */
import { detectEmergency } from "../emergency";
import type { EmergencyKind } from "../types";

export const TRIAGE_VERSION = "triage-rules@v1";
export type Level = "low" | "normal" | "high" | "urgent";
export const LEVELS: readonly Level[] = ["low", "normal", "high", "urgent"];
/** Score at or above which a level starts. Below the first one the level is "low". */
export const LEVEL_FROM: Record<Exclude<Level, "low">, number> = { normal: 15, high: 35, urgent: 55 };
/** Below this "how sure" the level is withheld, unless a danger signal is present. */
export const SURE_MIN = 45;

export interface TriageInput {
  title: string;
  description: string;
  category: string;
  area: string | null;
  hasLocation: boolean;
  /** Photos that are finished and clean. */
  photos: number;
  /** Videos that are finished and clean (counted apart from photos; either one is evidence). */
  videos?: number;
  /** People who said "me too" (the reporter is not counted). */
  affectedCount: number;
  durationText: string | null;
  affectedWho: string | null;
  /** The copilot's confidence (0 to 1) when it ran; it can only lower "how sure". */
  modelConfidence?: number | null;
}

export type PartId = "danger" | "category" | "people" | "duration" | "disruption";
export type CheckId = "text" | "place" | "photo" | "kind" | "duration" | "people";
export interface TriagePart { id: PartId; points: number; max: number; /** What in the case caused it (a matched word or number from the case itself). Never stored by shadow mode. */ hit: string | null; level?: "emergency" | "severe" | "hazard" | "strong" | "soft" }
export interface SureCheck { id: CheckId; points: number; max: number }
export interface Triage {
  version: string;
  serious: number;
  level: Level | null;
  withheld: boolean;
  withheldWhy: "thin_evidence" | "model_unsure" | null;
  emergency: EmergencyKind | null;
  /** A danger signal is shown although "how sure" is below the minimum. */
  dangerOverride: boolean;
  sure: number;
  parts: TriagePart[];
  checks: SureCheck[];
  modelConfidence: number | null;
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const toLatinDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
const norm = (s: string) => toLatinDigits(s.normalize("NFC")).toLowerCase();

// Words that point to a danger to life or health. Draft lists for the office team to review; they favour showing a warning over missing one.
const SEVERE = /(live wire|electric(al)? shock|electrocut|fallen (power )?line|open manhole|collaps|building fire|house fire|\bfire\b(?! (hydrant|station|brigade|extinguisher))|drown|snake ?bite|gas leak|landslide|dengue|cholera|diarrh|outbreak|injur|\baccident|dead body|বিদ্যুতের তার (ছিঁড়ে|ছিড়ে|পড়ে)|ছেঁড়া তার|ছেড়া তার|শক খে|বিদ্যুৎস্পৃষ্ট|খোলা ম্যানহোল|ধসে পড়|ভেঙে পড়|আগুন|ডুবে (গে|যা)|সাপের কামড়|গ্যাস লিক|ভূমিধস|ডেঙ্গু|কলেরা|ডায়রিয়া|প্রাদুর্ভাব|আহত|দুর্ঘটনা|মারা (গেছ|গিয়))/i;
const HAZARD = /(unsafe|danger|hazard|sinkhole|contaminat|sewage|mosquito|stagnant|flood|inundat|বন্যা|জলাবদ্ধতা|প্লাবিত|বিপজ্জনক|ঝুঁকি|বিপদ|দূষিত|ড্রেনের পানি উঠ|জমে আছে|মশা)/i;
// Service stopped or access blocked, then damaged or poor.
const STRONG = /(no (water|power|electricity|supply|light)|without (water|power|electricity)|blocked|cut off|impassable|out of order|not working|stopped|পানি নেই|বিদ্যুৎ নেই|বিদ্যুৎ থাকে না|পানি আসে না|বন্ধ|অচল|বিচ্ছিন্ন|আটকে|চলাচল করা যায় না|চলাচলের অযোগ্য)/i;
const SOFT = /(broken|damaged|leak|crack|dirty|overflow|garbage|pothole|ভাঙা|ভাঙ্গা|নষ্ট|ফাটা|লিক|ময়লা|আবর্জনা|উপচে|গর্ত|খানাখন্দ)/i;
const VULNERABLE = /(school|hospital|clinic|health cent|children|child|elderly|pregnant|patient|disabled|স্কুল|বিদ্যালয়|মাদ্রাসা|হাসপাতাল|স্বাস্থ্যকেন্দ্র|ক্লিনিক|শিশু|বাচ্চা|বৃদ্ধ|গর্ভবতী|রোগী|প্রতিবন্ধী)/i;

const CATEGORY_POINTS: Record<string, number> = { health: 15, electricity: 12, water: 12, flooding: 12, safety: 12, roads: 8, drainage: 8, environment: 6, education: 6, waste: 5, facilities: 4, other: 0 };

// Bangla letters such as ড় have a composed and a decomposed form; the text is normalised to NFC, so the patterns must be too.
const nfc = (re: RegExp) => new RegExp(re.source.normalize("NFC"), re.flags);
const [SEVERE_N, HAZARD_N, STRONG_N, SOFT_N, VULNERABLE_N] = [SEVERE, HAZARD, STRONG, SOFT, VULNERABLE].map(nfc);
const first = (re: RegExp, s: string) => re.exec(s)?.[0] ?? null;

/** Days from a free-text duration such as "3 weeks", "২ মাস", "since 10 days". Null when nothing readable is there. */
export function durationDays(text: string | null | undefined): number | null {
  if (!text) return null;
  const t = norm(text);
  const m = /(\d+(?:\.\d+)?)\s*(year|yr|বছর|month|মাস|week|সপ্তাহ|day|দিন)/.exec(t);
  if (m) {
    const n = Number(m[1]);
    const unit = m[2];
    const per = /year|yr|বছর/.test(unit) ? 365 : /month|মাস/.test(unit) ? 30 : /week|সপ্তাহ/.test(unit) ? 7 : 1;
    return n * per;
  }
  if (/(a|one|এক) ?(year|বছর)/.test(t)) return 365;
  if (/(a|one|এক) ?(month|মাস)/.test(t)) return 30;
  if (/(a|one|এক) ?(week|সপ্তাহ)/.test(t)) return 7;
  return null;
}

/** A head count from "200 families" or "২০ জন". Null when there is none. */
export function headCount(text: string | null | undefined): number | null {
  if (!text) return null;
  const m = /(\d+)/.exec(norm(text));
  return m ? Number(m[1]) : null;
}

export function levelFor(score: number): Level {
  return score >= LEVEL_FROM.urgent ? "urgent" : score >= LEVEL_FROM.high ? "high" : score >= LEVEL_FROM.normal ? "normal" : "low";
}

export function triage(i: TriageInput): Triage {
  const text = `${i.title}\n${i.description}`;
  const t = norm(text);
  const emergency = detectEmergency(text)?.kind ?? null;

  // How serious: five named parts, points add up to at most 100.
  const sev = first(SEVERE_N, t), haz = first(HAZARD_N, t);
  const danger: TriagePart = emergency ? { id: "danger", points: 60, max: 60, hit: emergency, level: "emergency" }
    : sev ? { id: "danger", points: 35, max: 60, hit: sev, level: "severe" }
    : haz ? { id: "danger", points: 15, max: 60, hit: haz, level: "hazard" }
    : { id: "danger", points: 0, max: 60, hit: null };
  const cat: TriagePart = { id: "category", points: CATEGORY_POINTS[i.category] ?? 0, max: 15, hit: i.category };
  const fromWho = headCount(i.affectedWho), fromMe = i.affectedCount > 0 ? i.affectedCount + 1 : null;
  const heads = Math.max(fromWho ?? 0, fromMe ?? 0);
  const vul = first(VULNERABLE_N, t);
  const headPts = heads >= 100 ? 12 : heads >= 20 ? 8 : heads >= 3 ? 4 : 0;
  const people: TriagePart = { id: "people", points: Math.min(15, headPts + (vul ? 5 : 0)), max: 15, hit: heads >= 3 ? String(heads) : vul };
  const days = durationDays(i.durationText) ?? durationDays(text);
  const duration: TriagePart = { id: "duration", points: days === null ? 0 : days >= 30 ? 10 : days >= 7 ? 6 : days >= 2 ? 3 : 0, max: 10, hit: days === null ? null : String(Math.round(days)) };
  const strong = first(STRONG_N, t), soft = first(SOFT_N, t);
  const disruption: TriagePart = strong ? { id: "disruption", points: 10, max: 10, hit: strong, level: "strong" } : soft ? { id: "disruption", points: 5, max: 10, hit: soft, level: "soft" } : { id: "disruption", points: 0, max: 10, hit: null };
  const parts = [danger, cat, people, duration, disruption];
  const serious = Math.min(100, parts.reduce((a, p) => a + p.points, 0));

  // How sure: how much evidence the case carries.
  const len = (i.title + i.description).trim().length;
  const checks: SureCheck[] = [
    { id: "text", points: len >= 120 ? 25 : len >= 40 ? 15 : 0, max: 25 },
    { id: "place", points: i.hasLocation ? 25 : (i.area ?? "").trim().length >= 3 ? 15 : 0, max: 25 },
    { id: "photo", points: i.photos > 0 || (i.videos ?? 0) > 0 ? 15 : 0, max: 15 },
    { id: "kind", points: i.category !== "other" ? 15 : 0, max: 15 },
    { id: "duration", points: days !== null ? 10 : 0, max: 10 },
    { id: "people", points: heads >= 1 ? 10 : 0, max: 10 },
  ];
  let sure = checks.reduce((a, c) => a + c.points, 0);
  const mc = i.modelConfidence != null && Number.isFinite(i.modelConfidence) ? Math.min(1, Math.max(0, i.modelConfidence)) : null;
  const cap = mc === null ? 100 : Math.round(mc * 100);
  const modelLimited = cap < sure;
  sure = Math.min(sure, cap);

  // A danger signal is never withheld: the office must see it even when the rest of the case is thin.
  const dangerSeen = danger.points >= 35;
  const withheld = !dangerSeen && sure < SURE_MIN;
  return {
    version: TRIAGE_VERSION, serious, level: withheld ? null : emergency ? "urgent" : levelFor(serious), withheld,
    withheldWhy: withheld ? (modelLimited ? "model_unsure" : "thin_evidence") : null,
    emergency, dangerOverride: dangerSeen && sure < SURE_MIN, sure, parts, checks, modelConfidence: mc,
  };
}

/** Parts without any text from the case, the only form shadow mode stores. */
export const plainParts = (parts: TriagePart[]) => parts.map((p) => ({ id: p.id, points: p.points, max: p.max }));

/** Distance in steps between two levels (0 = same). */
export const levelGap = (a: Level, b: Level) => Math.abs(LEVELS.indexOf(a) - LEVELS.indexOf(b));
