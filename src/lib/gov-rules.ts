/**
 * Government structure (NT-G1, migration 0302): the lists and plain checks shared by the browser forms and the server. No imports, so a screen can use it
 * without pulling server code. The database enforces the same rules again (check constraints and the hierarchy guard); this file only lets a form say
 * what is wrong before it is sent. `scripts/lib/gov-data.mjs` repeats the lists for the plain Node scripts; tests/unit/gov-rules.test.ts fails if they differ.
 */
export const GOV_KINDS = [
  "ministry", "division", "department", "directorate", "agency", "authority", "commission", "constitutional_body", "city_corporation", "pourashava",
  "upazila_parishad", "union_parishad", "zila_parishad", "district_administration", "upazila_administration", "field_office", "other",
] as const;
export type GovKind = (typeof GOV_KINDS)[number];

export const GOV_LEVELS = ["national", "division", "district", "upazila", "city", "union"] as const;
export type GovLevel = (typeof GOV_LEVELS)[number];

/** A local body must carry an administrative unit at exactly this level. */
export const LOCAL_KIND_LEVEL: Partial<Record<GovKind, GovLevel>> = {
  district_administration: "district", zila_parishad: "district", upazila_parishad: "upazila", upazila_administration: "upazila", union_parishad: "union", city_corporation: "city",
};

export const HOLDER_TITLES = ["minister", "state_minister", "deputy_minister", "adviser", "head_of_government"] as const;
export type HolderTitle = (typeof HOLDER_TITLES)[number];
/** Titles of which a body has only one current holder: end the old term before publishing the new one. */
export const ONE_AT_A_TIME: readonly HolderTitle[] = ["minister", "head_of_government"];

export const CATEGORY_BASES = ["primary", "supporting", "oversight"] as const;
export type CategoryBasis = (typeof CATEGORY_BASES)[number];

export const BODY_STATUSES = ["draft", "verified", "inactive"] as const;
export type BodyStatus = (typeof BODY_STATUSES)[number];
export const HOLDER_STATUSES = ["draft", "published", "ended", "withdrawn"] as const;
export type HolderStatus = (typeof HOLDER_STATUSES)[number];

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const DOMAIN_RE = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
export const HTTPS_RE = /^https:\/\/\S+$/;

const RANK: Record<GovLevel, number> = { national: 0, division: 1, district: 2, upazila: 3, city: 3, union: 4 };
export const levelRank = (l: GovLevel) => RANK[l];

/** Splits "a.example, b.example" into trimmed, lower-case, de-duplicated domains. */
export const parseDomains = (s: string): string[] => [...new Set(s.split(/[\s,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))].sort();

/** True when the https link sits on (or under) one of the stated official domains. No domains stated = nothing to compare. */
export function onOfficialDomain(url: string, domains: readonly string[]): boolean {
  if (!domains.length) return true;
  const m = /^https:\/\/([a-z0-9.-]+)(?::[0-9]*)?(?:[/?#]|$)/i.exec(url);
  if (!m) return false;
  const host = m[1].toLowerCase();
  return domains.some((d) => host === d || host.endsWith(`.${d}`));
}

export interface BodyDraft {
  slug: string; kind: string; level: string; name_bn: string; name_en: string; admin_unit_code?: string; parent_slug?: string;
  website_url?: string; notice_board_url?: string; official_domains?: string; source_url?: string; source_checked_at?: string;
}
/** The fields a form should mark as wrong, using the same rules as the database. Empty = nothing to fix. */
export function bodyProblems(b: BodyDraft, today: string): string[] {
  const bad: string[] = [];
  if (!SLUG_RE.test(b.slug) || b.slug.length > 80) bad.push("slug");
  if (!(GOV_KINDS as readonly string[]).includes(b.kind)) bad.push("kind");
  if (!(GOV_LEVELS as readonly string[]).includes(b.level)) bad.push("level");
  if (b.name_bn.trim().length < 2) bad.push("name_bn");
  if (b.name_en.trim().length < 2) bad.push("name_en");
  const need = LOCAL_KIND_LEVEL[b.kind as GovKind];
  if (need && b.level !== need) bad.push("level");
  if (need && !b.admin_unit_code?.trim()) bad.push("admin_unit_code");
  if (b.level === "national" && b.admin_unit_code?.trim()) bad.push("admin_unit_code");
  for (const f of ["website_url", "notice_board_url", "source_url"] as const) if (b[f]?.trim() && !HTTPS_RE.test(b[f]!.trim())) bad.push(f);
  const domains = parseDomains(b.official_domains ?? "");
  if (domains.some((d) => !DOMAIN_RE.test(d))) bad.push("official_domains");
  if (b.website_url?.trim() && HTTPS_RE.test(b.website_url.trim()) && !onOfficialDomain(b.website_url.trim(), domains)) bad.push("website_url");
  if (b.source_checked_at && b.source_checked_at > today) bad.push("source_checked_at");
  return [...new Set(bad)];
}

export interface HolderDraft { body_slug: string; name_bn: string; name_en: string; title: string; term_start: string; source_url: string; source_checked_at: string }
export function holderProblems(h: HolderDraft, today: string): string[] {
  const bad: string[] = [];
  if (!SLUG_RE.test(h.body_slug)) bad.push("body_slug");
  if (h.name_bn.trim().length < 2) bad.push("name_bn");
  if (h.name_en.trim().length < 2) bad.push("name_en");
  if (!(HOLDER_TITLES as readonly string[]).includes(h.title)) bad.push("title");
  if (!h.term_start || h.term_start > today) bad.push("term_start");
  if (!HTTPS_RE.test(h.source_url.trim())) bad.push("source_url");
  if (!h.source_checked_at || h.source_checked_at > today) bad.push("source_checked_at");
  return bad;
}
