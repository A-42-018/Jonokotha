// Pure helpers for the government-bodies scripts (check-gov-bodies, import-gov-bodies). No file or network access, so tests/unit/gov-data.test.ts can run them.
// Never invents data: it only checks what a sourced file already says. The lists below repeat src/lib/gov-rules.ts (plain Node cannot import TypeScript);
// tests/unit/gov-rules.test.ts fails if they ever differ.

export const GOV_KINDS = ["ministry", "division", "department", "directorate", "agency", "authority", "commission", "constitutional_body", "city_corporation", "pourashava",
  "upazila_parishad", "union_parishad", "zila_parishad", "district_administration", "upazila_administration", "field_office", "other"];
export const GOV_LEVELS = ["national", "division", "district", "upazila", "city", "union"];
export const LOCAL_KIND_LEVEL = { district_administration: "district", zila_parishad: "district", upazila_parishad: "upazila", upazila_administration: "upazila", union_parishad: "union", city_corporation: "city" };
const RANK = { national: 0, division: 1, district: 2, upazila: 3, city: 3, union: 4 };
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DOMAIN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
const HTTPS = /^https:\/\/\S+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function onOfficialDomain(url, domains) {
  if (!domains?.length) return true;
  const m = /^https:\/\/([a-z0-9.-]+)(?::[0-9]*)?(?:[/?#]|$)/i.exec(url);
  if (!m) return false;
  const host = m[1].toLowerCase();
  return domains.some((d) => host === d || host.endsWith(`.${d}`));
}

/** Header every data file needs: where the list comes from, under what licence, and when it was fetched. */
export function checkSource(src, today = new Date().toISOString().slice(0, 10)) {
  const bad = [];
  if (!src || typeof src !== "object") return ["the file has no source header"];
  for (const f of ["name", "url", "license", "fetched_at"]) if (!src[f] || typeof src[f] !== "string") bad.push(`source.${f} is missing`);
  if (src.url && !HTTPS.test(src.url)) bad.push("source.url must be an https link");
  if (src.fetched_at && !DATE.test(src.fetched_at)) bad.push("source.fetched_at must be a date (YYYY-MM-DD)");
  else if (src.fetched_at && src.fetched_at > today) bad.push("source.fetched_at is in the future");
  return bad;
}

/**
 * Problems in a list of bodies; an empty list means the file can be imported. `known` is a Set of slugs that already exist (from an earlier import),
 * so a later file may name them as parents. Parents must come before their children, exactly as the server requires.
 */
export function checkGovBodies(items, { known = new Set(), today = new Date().toISOString().slice(0, 10) } = {}) {
  const bad = [];
  const seen = new Map();
  for (const [i, b] of items.entries()) {
    const at = `body ${i + 1} (${b?.slug ?? "?"})`;
    if (!b || typeof b !== "object") { bad.push(`${at}: not an object`); continue; }
    if (typeof b.slug !== "string" || !SLUG.test(b.slug) || b.slug.length > 80) bad.push(`${at}: slug must be lower-case words joined by hyphens, at most 80 characters`);
    if (seen.has(b.slug)) bad.push(`${at}: duplicate slug`);
    if (!GOV_KINDS.includes(b.kind)) bad.push(`${at}: unknown kind "${b.kind}"`);
    if (!GOV_LEVELS.includes(b.level)) bad.push(`${at}: unknown level "${b.level}"`);
    for (const f of ["name_bn", "name_en"]) if (typeof b[f] !== "string" || b[f].trim().length < 2 || b[f].length > 200) bad.push(`${at}: ${f} is missing or too long`);
    if (b.name_bn && b.name_en && b.name_bn === b.name_en) bad.push(`${at}: name_bn equals name_en (a Bangla name was not supplied)`);
    const need = LOCAL_KIND_LEVEL[b.kind];
    if (need && b.level !== need) bad.push(`${at}: a ${b.kind} belongs at level ${need}`);
    if (need && !b.admin_unit_code) bad.push(`${at}: a ${b.kind} needs admin_unit_code`);
    if (b.level === "national" && b.admin_unit_code) bad.push(`${at}: a national body has no admin_unit_code`);
    for (const f of ["website_url", "notice_board_url", "source_url"]) if (b[f] != null && !HTTPS.test(b[f])) bad.push(`${at}: ${f} must be an https link`);
    if (b.official_domains != null && (!Array.isArray(b.official_domains) || b.official_domains.some((d) => typeof d !== "string" || !DOMAIN.test(d)))) bad.push(`${at}: official_domains must be lower-case domain names`);
    if (b.website_url && HTTPS.test(b.website_url) && !onOfficialDomain(b.website_url, b.official_domains)) bad.push(`${at}: website_url is not on one of its official_domains`);
    if (b.source_checked_at != null && (!DATE.test(b.source_checked_at) || b.source_checked_at > today)) bad.push(`${at}: source_checked_at must be a date that is not in the future`);
    if (b.parent_slug != null) {
      const parent = seen.get(b.parent_slug);
      if (b.parent_slug === b.slug) bad.push(`${at}: a body cannot be its own parent`);
      else if (!parent && !known.has(b.parent_slug)) bad.push(`${at}: parent ${b.parent_slug} is missing or comes later (parents go first)`);
      else if (parent && GOV_LEVELS.includes(b.level) && GOV_LEVELS.includes(parent.level) && RANK[b.level] < RANK[parent.level]) bad.push(`${at}: a ${b.level} body cannot sit under a ${parent.level} body`);
    }
    seen.set(b.slug, b);
  }
  return bad;
}

/** Splits into batches of at most `size` (the server takes 500), keeping order so parents stay before children. */
export function batches(items, size = 500) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** What the file contains, for the person who checks it: counts per kind and per level, and how many bodies lack an official website. */
export function summarize(items) {
  const count = (f) => items.reduce((m, b) => ({ ...m, [b[f]]: (m[b[f]] ?? 0) + 1 }), {});
  return { total: items.length, kinds: count("kind"), levels: count("level"), withoutWebsite: items.filter((b) => !b.website_url).length };
}
