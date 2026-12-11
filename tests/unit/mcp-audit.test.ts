import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { genesis, rowHash, sha256 } from "../../scripts/lib/chain-verify.mjs";
import { makeHandler, makeHttpServer, statusOf } from "../../scripts/lib/mcp-audit.mjs";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
function chain(caseNo: number, count: number) {
  const issue = id(caseNo); let prev: string = genesis(issue);
  return Array.from({ length: count }, (_, i) => {
    const e = { issue_id: issue, event_id: id(caseNo * 100 + i), chain_seq: i + 1, prev_hash: prev, row_hash: "", event_type: "status_change", from_status: "received", to_status: "acknowledged",
      actor_id: null, is_public: true, chained_at: `2026-12-01T10:0${i}:00.000000Z`, message_sha256: "-", note_sha256: "-", metadata_sha256: sha256("{}") };
    e.row_hash = rowHash(prev, e); prev = e.row_hash;
    return e;
  });
}

const dir = mkdtempSync(join(tmpdir(), "jk-audit-"));
const good = [...chain(1, 3), ...chain(2, 2)];
writeFileSync(join(dir, "good.json"), JSON.stringify({ data: { events: good, fingerprints: [] } }));
writeFileSync(join(dir, "changed.json"), JSON.stringify({ events: good.map((e, i) => (i === 1 ? { ...e, to_status: "closed" } : e)), fingerprints: [] }));

const handle = makeHandler({ dir, base: "http://site.test" });
async function call(name: string, args: Record<string, unknown> = {}, h = handle) {
  const r = (await h({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } })) as { result: { isError: boolean; content: { text: string }[] } };
  const text = r.result.content[0].text;
  return { isError: r.result.isError, text, data: r.result.isError ? null : JSON.parse(text) };
}

describe("audit MCP server (WP E)", () => {
  it("offers three tools, all read-only", async () => {
    const r = (await handle({ jsonrpc: "2.0", id: 1, method: "tools/list" })) as { result: { tools: { name: string; annotations: { readOnlyHint: boolean } }[] } };
    expect(r.result.tools.map((t) => t.name)).toEqual(["verify_case_chain", "daily_fingerprints", "chain_status"]);
    expect(r.result.tools.every((t) => t.annotations.readOnlyHint)).toBe(true);
  });

  it("passes an untouched export and finds a changed event", async () => {
    expect((await call("verify_case_chain", { file: "good.json" })).data).toMatchObject({ ok: true, cases: 2, events: 5 });
    const bad = (await call("verify_case_chain", { file: "changed.json" })).data;
    expect(bad.ok).toBe(false);
    expect(bad.problems[0].code).toBe("hash");
  });

  it("can check one case alone", async () => {
    expect((await call("verify_case_chain", { file: "changed.json", case_id: id(2) })).data).toMatchObject({ ok: true, cases: 1, events: 2 });
    expect((await call("verify_case_chain", { file: "good.json", case_id: id(7) })).isError).toBe(true);
  });

  it("reads nothing outside its folder", async () => {
    const outside = join(mkdtempSync(join(tmpdir(), "jk-other-")), "x.json");
    writeFileSync(outside, "{}");
    for (const file of [outside, `../${outside.split(/[\\/]/).slice(-2).join("/")}`]) {
      const r = await call("verify_case_chain", { file });
      expect(r.isError).toBe(true);
      expect(r.text).toMatch(/audit folder/);
    }
    expect((await call("verify_case_chain", { file: "notes.txt" })).isError).toBe(true);
  });

  it("refuses arguments it does not know", async () => {
    expect((await call("chain_status", { url: "http://elsewhere.test" })).isError).toBe(true);
  });

  it("reads the public fingerprints and reports a missed day", async () => {
    const fps = ["2026-12-04", "2026-12-02", "2026-12-01"].map((day) => ({ day, case_count: 1, event_count: 1, fingerprint: "ab", heads_digest: "cd" }));
    const fetchImpl = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ data: { chain_started_at: "2026-12-01", fingerprints: fps } })));
    const h = makeHandler({ dir, base: "http://site.test", fetchImpl, now: () => new Date("2026-12-07T12:00:00Z") });
    const list = (await call("daily_fingerprints", { limit: 500 }, h)).data;
    expect(String(fetchImpl.mock.calls[0][0])).toBe("http://site.test/api/v1/audit/fingerprints?limit=90");
    expect(list.fingerprints[0]).toEqual({ day: "2026-12-04", case_count: 1, event_count: 1, fingerprint: "ab" });
    expect((await call("chain_status", {}, h)).data).toMatchObject({ latest_day: "2026-12-04", missing_days: ["2026-12-03"], days_behind: 2 });
  });

  it("says so when there is no fingerprint or the site fails", async () => {
    expect(statusOf({ fingerprints: [] }, new Date()).days_recorded).toBe(0);
    const h = makeHandler({ dir, base: "http://site.test", fetchImpl: vi.fn().mockImplementation(async () => new Response("no", { status: 503 })) });
    expect((await call("chain_status", {}, h)).text).toBe("The site answered HTTP 503.");
  });

  it("over HTTP, answers only with the token", async () => {
    expect(() => makeHttpServer(handle, "short")).toThrow(/32/);
    const token = "t".repeat(40);
    const server = makeHttpServer(handle, token);
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" });
    try {
      expect((await fetch(url, { method: "POST", body })).status).toBe(401);
      expect((await fetch(url, { method: "POST", body, headers: { authorization: `Bearer ${"x".repeat(40)}` } })).status).toBe(401);
      const ok = await fetch(url, { method: "POST", body, headers: { authorization: `Bearer ${token}` } });
      expect(await ok.json()).toEqual({ jsonrpc: "2.0", id: 1, result: {} });
    } finally { server.close(); }
  });

  it("runs over stdio, one answer per line", () => {
    const input = [{ jsonrpc: "2.0", id: 1, method: "initialize" }, { jsonrpc: "2.0", method: "notifications/initialized" }, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "verify_case_chain", arguments: { file: "good.json" } } }]
      .map((m) => JSON.stringify(m)).join("\n") + "\n";
    const r = spawnSync(process.execPath, ["scripts/mcp-audit.mjs"], { input, encoding: "utf8", env: { ...process.env, JONOKOTHA_AUDIT_DIR: dir } });
    const lines = r.stdout.trim().split("\n").map((l) => JSON.parse(l));
    expect(lines.map((l) => l.id)).toEqual([1, 2]);
    expect(lines[0].result.serverInfo.name).toBe("jonokotha-audit");
    expect(JSON.parse(lines[1].result.content[0].text).ok).toBe(true);
  });
});
