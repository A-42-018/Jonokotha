import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cutoffOf, fingerprintOf, genesis, rowHash, sha256, verifyChain } from "../../scripts/lib/chain-verify.mjs";

/** Builds an export the way the database does (migrations 0099 and 0100), so the checker is tested against a real-shaped chain. */
type Ev = { issue_id: string; event_id: string; chain_seq: number; prev_hash: string; row_hash: string; event_type: string; from_status: string | null; to_status: string | null;
  actor_id: string | null; is_public: boolean; chained_at: string; message_sha256: string; note_sha256: string; metadata_sha256: string };
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
function chain(issueNo: number, count: number, startAt: string): Ev[] {
  const issue = id(issueNo), out: Ev[] = []; let prev = genesis(issue);
  for (let i = 1; i <= count; i++) {
    const at = new Date(Date.parse(startAt) + i * 60_000).toISOString().replace(/\.(\d{3})Z$/, ".$1000Z");
    const e = { issue_id: issue, event_id: id(issueNo * 100 + i), chain_seq: i, prev_hash: prev, row_hash: "", event_type: i === 1 ? "submitted" : "status_change", from_status: i === 1 ? null : "received", to_status: "acknowledged",
      actor_id: i === 1 ? null : id(9000), is_public: i % 2 === 1, chained_at: at, message_sha256: i === 2 ? sha256("hello") : "-", note_sha256: "-", metadata_sha256: sha256("{}") };
    e.row_hash = rowHash(prev, e); prev = e.row_hash; out.push(e);
  }
  return out;
}
function build() {
  const events = [...chain(1, 4, "2026-12-01T10:00:00.000Z"), ...chain(2, 3, "2026-12-01T11:00:00.000Z"), ...chain(3, 5, "2026-12-02T09:00:00.000Z")];
  const byCase = new Map<string, Ev[]>();
  for (const e of events) byCase.set(e.issue_id, [...(byCase.get(e.issue_id) ?? []), e]);
  const fingerprints: Record<string, unknown>[] = []; let prev = "start";
  for (const day of ["2026-12-01", "2026-12-02"]) {
    const f = fingerprintOf(byCase, day, prev);
    fingerprints.push({ day, cutoff_at: cutoffOf(day), prev_fingerprint: prev, ...f }); prev = f.fingerprint;
  }
  return { events, fingerprints };
}
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const codes = (exp: Parameters<typeof verifyChain>[0], opts = {}) => verifyChain(exp, opts).problems.map((p: { code: string }) => p.code);

describe("offline checker for the tamper-evident history", () => {
  it("passes an untouched chain and its fingerprints", () => {
    const r = verifyChain(build());
    expect(r.problems).toEqual([]);
    expect(r).toMatchObject({ ok: true, stats: { cases: 3, events: 12, fingerprints: 2 } });
  });

  it("the first day's fingerprint counts only the cases written before its cutoff", () => {
    const { fingerprints } = build();
    expect(fingerprints[0]).toMatchObject({ case_count: 2, event_count: 7 });
    expect(fingerprints[1]).toMatchObject({ case_count: 3, event_count: 12 });
  });

  it("one changed byte fails (a status changed after the fact)", () => {
    const x = build(); x.events[2].to_status = "resolved";
    expect(codes(x)).toContain("hash");
  });

  it("a changed hash that is also recomputed still breaks the link to the next row", () => {
    const x = build(); x.events[1].to_status = "resolved"; x.events[1].row_hash = rowHash(x.events[1].prev_hash, x.events[1]);
    expect(codes(x)).toContain("link");
  });

  it("one removed row fails", () => {
    const x = build(); x.events.splice(1, 1);
    expect(codes(x)).toEqual(expect.arrayContaining(["sequence"]));
  });

  it("a removed LAST row of a case is caught by the daily fingerprint, not by the chain alone", () => {
    const x = build(); x.events.splice(3, 1);                 // last row of case 1
    expect(verifyChain({ events: x.events }).ok).toBe(true);   // without fingerprints nothing follows it: the honest limit
    expect(codes(x)).toEqual(expect.arrayContaining(["fingerprint_counts", "fingerprint_heads"]));
  });

  it("one reordered row fails", () => {
    const x = build(); [x.events[1], x.events[2]] = [x.events[2], x.events[1]];
    expect(codes(x)).toEqual(expect.arrayContaining(["sequence"]));
    const y = build();                                          // as the database would show a swap: numbers swapped too, hashes kept
    [y.events[1], y.events[2]] = [y.events[2], y.events[1]]; y.events[1].chain_seq = 2; y.events[2].chain_seq = 3;
    expect(codes(y)).toEqual(expect.arrayContaining(["link", "hash"]));
  });

  it("an added row fails", () => {
    const x = build(); const extra = { ...x.events[0], event_id: id(777), chain_seq: 2 };
    x.events.splice(1, 0, extra);
    expect(verifyChain(x).ok).toBe(false);
  });

  it("a rewritten fingerprint, a broken fingerprint link and a wrong published copy fail", () => {
    const a = build(); (a.fingerprints[0] as { heads_digest: string }).heads_digest = sha256("x");
    expect(codes(a)).toContain("fingerprint_heads");
    const b = build(); (b.fingerprints[1] as { prev_fingerprint: string }).prev_fingerprint = sha256("y");
    expect(verifyChain(b).ok).toBe(false);
    const good = build();
    const real = (good.fingerprints[1] as { fingerprint: string }).fingerprint;
    expect(verifyChain(good, { published: { "2026-12-02": real } }).ok).toBe(true);
    expect(codes(good, { published: { "2026-12-02": sha256("other") } })).toContain("published_mismatch");
    expect(codes(good, { published: { "2026-12-09": real } })).toContain("published_missing");
  });

  it("a whole-database rewrite with every hash recomputed is caught only by a published fingerprint", () => {
    const orig = build();
    const published = { "2026-12-02": (orig.fingerprints[1] as { fingerprint: string }).fingerprint };
    // The attacker changes a status, recomputes the rest of that case and every later hash, and the fingerprints.
    const events = chain(1, 4, "2026-12-01T10:00:00.000Z");
    const forged = [...events]; forged[0] = { ...forged[0], to_status: "rejected" };
    let prev = genesis(id(1)); for (const e of forged) { e.prev_hash = prev; e.row_hash = rowHash(prev, e); prev = e.row_hash; }
    const all = [...forged, ...orig.events.filter((e) => e.issue_id !== id(1))];
    const byCase = new Map<string, Ev[]>(); for (const e of all) byCase.set(e.issue_id, [...(byCase.get(e.issue_id) ?? []), e]);
    const fingerprints: Record<string, unknown>[] = []; let p = "start";
    for (const day of ["2026-12-01", "2026-12-02"]) { const f = fingerprintOf(byCase, day, p); fingerprints.push({ day, cutoff_at: cutoffOf(day), prev_fingerprint: p, ...f }); p = f.fingerprint; }
    expect(verifyChain({ events: all, fingerprints }).ok).toBe(true);                      // consistent in itself: nothing inside the file shows it
    expect(codes({ events: all, fingerprints }, { published })).toContain("published_mismatch"); // the outside copy does
  });

  it("the command line exits 0 on a good file, 1 on a break, 2 on unreadable input, and opens no network", () => {
    const dir = mkdtempSync(join(tmpdir(), "chain-"));
    const good = join(dir, "good.json"), badf = join(dir, "bad.json");
    const x = build(); writeFileSync(good, JSON.stringify({ data: x }));
    const y = clone(x); y.events[5].metadata_sha256 = sha256("tampered"); writeFileSync(badf, JSON.stringify(y));
    const run = (f: string) => spawnSync(process.execPath, ["scripts/verify-chain.mjs", f], { encoding: "utf8" });
    expect(run(good)).toMatchObject({ status: 0 });
    expect(run(badf)).toMatchObject({ status: 1 });
    expect(run(join(dir, "missing.json"))).toMatchObject({ status: 2 });
    expect(execFileSync("node", ["-e", "process.stdout.write('ok')"], { encoding: "utf8" })).toBe("ok");
    const src = readFileSync("scripts/verify-chain.mjs", "utf8") + readFileSync("scripts/lib/chain-verify.mjs", "utf8");
    expect(src).not.toMatch(/fetch\(|node:https?|node:net|XMLHttpRequest|WebSocket/);
  });

  it("the hashed fields and their order are the same in the SQL function and the checker", () => {
    const sql = readFileSync("supabase/migrations/0099_event_hash_chain.sql", "utf8");
    const body = /create or replace function chain_row_hash[\s\S]*?\$\$;/.exec(sql)![0];
    const order = ["p_prev", "e.chain_seq", "e.issue_id", "e.id::text", "e.event_type", "e.from_status", "e.to_status", "e.actor_id", "e.is_public", "e.chained_at", "e.public_message", "e.internal_note", "e.metadata"];
    let at = -1;
    for (const f of order) { const i = body.indexOf(f, at + 1); expect(i, f).toBeGreaterThan(at); at = i; }
    expect(body).toContain("E'\\x1f'");
    const js = readFileSync("scripts/lib/chain-verify.mjs", "utf8");
    const jsOrder = ["prev,", "e.chain_seq", "e.issue_id", "e.event_id", "e.event_type", "e.from_status", "e.to_status", "e.actor_id", "e.is_public", "e.chained_at", "e.message_sha256", "e.note_sha256", "e.metadata_sha256"];
    const fn = /export function rowHash[\s\S]*?\r?\n}\r?\n/.exec(js)![0];
    let j = -1; for (const f of jsOrder) { const i = fn.indexOf(f, j + 1); expect(i, f).toBeGreaterThan(j); j = i; }
  });
});
