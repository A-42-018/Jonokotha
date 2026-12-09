// Pure helpers for the area-data scripts (build-admin-units, import-admin-units, check-constituency-units, import-constituency-units).
// Nothing here reads a file or the network, so tests/unit/area-data.test.ts can run it. Never invents data: every function only checks or reshapes
// what a sourced file already says.

export const LEVEL_ORDER = ["division", "district", "upazila", "city", "union", "ward"];
const CODE = /^[A-Za-z0-9._-]{1,40}$/;
const PARENT_LEVEL = { district: ["division"], upazila: ["district"], city: ["district", "division"], union: ["upazila", "city"], ward: ["city", "union"] };

/** Problems in a list of admin units ([{level, code, name_bn, name_en, parent_code?}]); an empty list means the file can be imported. */
export function checkAdminUnits(units) {
  const bad = [];
  const seen = new Map();
  for (const [i, u] of units.entries()) {
    const at = `unit ${i + 1} (${u?.code ?? "?"})`;
    if (!u || typeof u !== "object") { bad.push(`${at}: not an object`); continue; }
    if (!LEVEL_ORDER.includes(u.level)) bad.push(`${at}: unknown level "${u.level}"`);
    if (typeof u.code !== "string" || !CODE.test(u.code)) bad.push(`${at}: code must match ${CODE}`);
    for (const f of ["name_bn", "name_en"]) if (typeof u[f] !== "string" || !u[f].trim() || u[f].length > 120) bad.push(`${at}: ${f} is empty or longer than 120 characters`);
    if (u.name_bn && u.name_en && u.name_bn === u.name_en) bad.push(`${at}: name_bn equals name_en (a Bangla name was not supplied)`);
    const key = `${u.level}|${u.code}`;
    if (seen.has(key)) bad.push(`${at}: duplicate code in level ${u.level}`);
    seen.set(key, u);
    if (u.level !== "division") {
      if (!u.parent_code) bad.push(`${at}: a ${u.level} needs a parent_code`);
      else {
        const parent = units.slice(0, i).find((p) => p.code === u.parent_code);
        if (!parent) bad.push(`${at}: parent ${u.parent_code} is missing or comes later (parents go first)`);
        else if (!(PARENT_LEVEL[u.level] ?? []).includes(parent.level)) bad.push(`${at}: a ${u.level} cannot sit under a ${parent.level}`);
      }
    }
  }
  return bad;
}

/** Splits units into batches of at most `size` (the server takes 500), keeping parents before children. */
export function batches(items, size = 500) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Source header every data file must carry (the importer refuses anything less). */
export function checkSource(src, { needsReviewer = false } = {}) {
  const bad = [];
  if (!src || typeof src !== "object") return ["the file has no source header"];
  for (const f of ["name", "url", "license", "fetched_at"]) if (!src[f] || typeof src[f] !== "string") bad.push(`source.${f} is missing`);
  if (src.url && !/^https?:\/\//.test(src.url)) bad.push("source.url must be an http(s) link");
  if (src.fetched_at && !/^\d{4}-\d{2}-\d{2}$/.test(src.fetched_at)) bad.push("source.fetched_at must be a date (YYYY-MM-DD)");
  if (needsReviewer && !String(src.reviewed_by ?? "").trim()) bad.push("source.reviewed_by is missing (a second person must check a sample)");
  return bad;
}

/**
 * Problems in the constituency-unit file: every constituency_key must be a known seat, every unit code a known unit, no key twice.
 * `seatKeys` and `unitCodes` are Sets built from the seat file and the admin-unit file.
 */
export function checkConstituencyUnits(items, seatKeys, unitCodes) {
  const bad = [];
  const seen = new Set();
  for (const [i, it] of items.entries()) {
    const at = `item ${i + 1} (${it?.constituency_key ?? "?"})`;
    if (!seatKeys.has(it?.constituency_key)) bad.push(`${at}: unknown constituency key`);
    if (seen.has(it?.constituency_key)) bad.push(`${at}: constituency listed twice`);
    seen.add(it?.constituency_key);
    if (!Array.isArray(it?.unit_codes) || it.unit_codes.length === 0) { bad.push(`${at}: unit_codes is empty`); continue; }
    for (const c of it.unit_codes) if (!unitCodes.has(c)) bad.push(`${at}: unknown unit code ${c}`);
  }
  return bad;
}

/** A fixed, repeatable sample (every `n`-th item, at least 1) for the second-person check; 10% by default. */
export function reviewSample(items, share = 0.1) {
  if (!items.length) return [];
  const step = Math.max(1, Math.round(1 / share));
  return items.filter((_, i) => i % step === 0);
}

/** Share of the 300 seats that have unit links, for the coverage report. */
export function coverage(items, totalSeats) {
  return { linked: items.length, total: totalSeats, percent: totalSeats ? Math.round((items.length / totalSeats) * 1000) / 10 : 0 };
}

// ---- geometry for build-admin-units.mjs ----------------------------------------------------------------------------------------------------

/** Ray casting: is the point inside the ring ([[x, y], ...])? */
export function inRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export const outerRings = (geom) => (geom.type === "MultiPolygon" ? geom.coordinates.map((p) => p[0]) : [geom.coordinates[0]]);
export function ringCentroid(ring) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]; a += f; cx += (ring[j][0] + ring[i][0]) * f; cy += (ring[j][1] + ring[i][1]) * f; }
  return a === 0 ? ring[0] : [cx / (3 * a), cy / (3 * a)];
}
/** The parent whose outline holds the child's representative point (centroid of its largest ring; if that falls outside every parent, the most vertices decide). */
export function findParent(child, parents) {
  const rings = outerRings(child.geometry).sort((a, b) => b.length - a.length);
  const pt = ringCentroid(rings[0]);
  const direct = parents.find((p) => outerRings(p.geometry).some((r) => inRing(pt, r)));
  if (direct) return direct;
  let best = null, bestN = 0;
  for (const p of parents) {
    const n = rings[0].filter((v) => outerRings(p.geometry).some((r) => inRing(v, r))).length;
    if (n > bestN) { best = p; bestN = n; }
  }
  return best;
}
