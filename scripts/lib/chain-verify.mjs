// Offline check of the tamper-evident case history (WP 10). Pure functions: no network, no database, no files; the CLI is scripts/verify-chain.mjs.
// Repeats, byte for byte, the hashing of the SQL function chain_row_hash() (migration 0099) and of record_chain_fingerprint() (migration 0100).
// What a pass means: every case chain is unbroken inside the export, and every daily fingerprint in it matches the chain.
// What it does NOT mean: that the export is the real database. Whoever owns the database can rewrite everything consistently; only a fingerprint
// copied somewhere outside the database (pass it as `published`) catches that.
import { createHash } from "node:crypto";

const SEP = "\x1f";
export const sha256 = (s) => createHash("sha256").update(s, "utf8").digest("hex");
const dash = (v) => (v === null || v === undefined || v === "" ? "-" : String(v));

/** The start marker a case chain links to before its first row. */
export const genesis = (issueId) => `genesis:${issueId}`;

/** sha256 of one row, from the previous hash and the fields the export carries (text is already hashed in the export). */
export function rowHash(prev, e) {
  return sha256([
    prev, String(e.chain_seq), e.issue_id, e.event_id, e.event_type, dash(e.from_status), dash(e.to_status), dash(e.actor_id), String(e.is_public),
    e.chained_at, dash(e.message_sha256), dash(e.note_sha256), e.metadata_sha256,
  ].join(SEP));
}

/** The heads of all cases as of a cutoff (ISO text, same format as chained_at): the newest row of each case that was chained before it. */
function headsAt(byCase, cutoff) {
  const heads = [];
  for (const [id, rows] of byCase) {
    let last = null;
    for (const r of rows) if (r.chained_at < cutoff) last = r;
    if (last) heads.push({ issue_id: id, n: last.chain_seq, row_hash: last.row_hash });
  }
  return heads.sort((a, b) => (a.issue_id < b.issue_id ? -1 : a.issue_id > b.issue_id ? 1 : 0));
}

export const cutoffOf = (day) => {
  const d = new Date(`${day}T00:00:00.000Z`); d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().replace(/\.(\d{3})Z$/, ".$1000Z");
};

/** Fingerprint of one finished day, from the chain rows (same arithmetic as record_chain_fingerprint). */
export function fingerprintOf(byCase, day, prev) {
  const heads = headsAt(byCase, cutoffOf(day));
  const digest = sha256(heads.map((h) => `${h.issue_id}:${h.n}:${h.row_hash}`).join("\n"));
  const cases = heads.length, events = heads.reduce((s, h) => s + h.n, 0);
  return { case_count: cases, event_count: events, heads_digest: digest, fingerprint: sha256([prev, day, String(cases), String(events), digest].join("|")) };
}

/**
 * @param {{events?: object[], fingerprints?: object[]}} exp  the export: events in the order the database gave them (by case, then number)
 * @param {{published?: Record<string,string>}} [opts]        fingerprints copied somewhere outside the database, by day
 * @returns {{ok: boolean, problems: {code: string, message: string}[], stats: {cases: number, events: number, fingerprints: number, published: number}}}
 */
export function verifyChain(exp, opts = {}) {
  const problems = [];
  const bad = (code, message) => problems.push({ code, message });
  const events = Array.isArray(exp?.events) ? exp.events : [];
  const fps = [...(Array.isArray(exp?.fingerprints) ? exp.fingerprints : [])].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  if (!Array.isArray(exp?.events)) bad("bad_input", "The export has no events list.");

  const byCase = new Map(); const seenEvent = new Set(); let lastCase = null;
  for (const e of events) {
    if (!byCase.has(e.issue_id)) byCase.set(e.issue_id, []);
    else if (lastCase !== e.issue_id) bad("not_grouped", `Rows of case ${e.issue_id} are not together in the export.`);
    lastCase = e.issue_id;
    byCase.get(e.issue_id).push(e);
    if (seenEvent.has(e.event_id)) bad("duplicate_event", `Event ${e.event_id} appears twice.`);
    seenEvent.add(e.event_id);
  }
  for (const [id, rows] of byCase) {
    let prev = genesis(id), prevAt = null;
    rows.forEach((r, i) => {
      const where = `case ${id} number ${r.chain_seq}`;
      if (r.chain_seq !== i + 1) bad("sequence", `${where}: expected number ${i + 1} (a row was removed, added or moved).`);
      if (r.prev_hash !== prev) bad("link", `${where}: does not link to the row before it.`);
      if (rowHash(r.prev_hash, r) !== r.row_hash) bad("hash", `${where}: the row's content does not match its hash (changed after it was written).`);
      if (prevAt !== null && r.chained_at < prevAt) bad("time_order", `${where}: written earlier than the row before it.`);
      prev = r.row_hash; prevAt = r.chained_at;
    });
  }

  let prevFp = null;
  for (const f of fps) {
    const calc = fingerprintOf(byCase, f.day, f.prev_fingerprint);
    if (f.cutoff_at && f.cutoff_at !== cutoffOf(f.day) && new Date(f.cutoff_at).getTime() !== new Date(cutoffOf(f.day)).getTime()) bad("fingerprint_cutoff", `Fingerprint ${f.day}: wrong cutoff time.`);
    if (calc.case_count !== f.case_count || calc.event_count !== f.event_count) bad("fingerprint_counts", `Fingerprint ${f.day}: the chain has ${calc.case_count} cases and ${calc.event_count} events at that day's end, the fingerprint says ${f.case_count} and ${f.event_count} (rows missing or added).`);
    if (calc.heads_digest !== f.heads_digest) bad("fingerprint_heads", `Fingerprint ${f.day}: the chain heads at that day's end do not match.`);
    if (calc.fingerprint !== f.fingerprint) bad("fingerprint_value", `Fingerprint ${f.day}: the code does not match its own parts.`);
    if (prevFp !== null && f.prev_fingerprint !== prevFp) bad("fingerprint_link", `Fingerprint ${f.day}: does not follow the fingerprint before it.`);
    prevFp = f.fingerprint;
  }
  const published = opts.published ?? {};
  for (const [day, hex] of Object.entries(published)) {
    const f = fps.find((x) => x.day === day);
    if (!f) bad("published_missing", `Published fingerprint for ${day}: the export has no fingerprint for that day.`);
    else if (f.fingerprint !== hex) bad("published_mismatch", `Published fingerprint for ${day} does not match the export: history was rewritten or this is not the same database.`);
  }
  return { ok: problems.length === 0, problems, stats: { cases: byCase.size, events: events.length, fingerprints: fps.length, published: Object.keys(published).length } };
}
