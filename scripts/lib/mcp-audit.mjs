// WP E: the third MCP server, "jonokotha-audit". It lets an AI assistant check the tamper-evident case history on the
// user's own machine. Read-only. It reads two things: export files in one folder, and the public daily fingerprints of one
// site. It has no database connection and no key. The CLI is scripts/mcp-audit.mjs; docs/aibc/mcp-inventory.md says how to connect.
import { createHash, timingSafeEqual } from "node:crypto";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { resolve, sep } from "node:path";
import { verifyChain } from "./chain-verify.mjs";

export const PROTOCOL_VERSION = "2025-03-26";
const MAX_FILE = 50 * 1024 * 1024;
const MAX_BODY = 64 * 1024;
const DAY = 86_400_000;
const LIMIT_NOTE = "A pass shows the data is consistent with itself. Only a fingerprint copied somewhere outside the database shows that the database was not rewritten.";

const readOnly = { readOnlyHint: true, destructiveHint: false };
export const TOOLS = [
  {
    name: "verify_case_chain",
    description: "Check an exported case history file for changed, removed or reordered events. Reads a .json export from the audit folder (made by an administrator from GET /api/v1/audit/chain). Give case_id to check one case only.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["file"],
      properties: {
        file: { type: "string", description: "File name inside the audit folder, for example export.json" },
        case_id: { type: "string", description: "Check only this case (its id in the export)" },
        published: { type: "object", additionalProperties: { type: "string" }, description: "Fingerprints copied outside the database, as {\"YYYY-MM-DD\": \"hex\"}" },
      },
    },
    annotations: readOnly,
  },
  {
    name: "daily_fingerprints",
    description: "The public daily fingerprints of the site's case history, newest first: day, number of cases and events, and the fingerprint. No names and no report text.",
    inputSchema: { type: "object", additionalProperties: false, properties: { limit: { type: "integer", minimum: 1, maximum: 90, default: 14 } } },
    annotations: readOnly,
  },
  {
    name: "chain_status",
    description: "Is the daily fingerprint being recorded? Says when the chain started, the latest day, and any days that were missed.",
    inputSchema: { type: "object", additionalProperties: false, properties: {} },
    annotations: readOnly,
  },
];

/** A problem the caller can act on; its message is shown to the assistant. Anything else is reported without detail. */
class ToolError extends Error {}

function readExport(dir, name) {
  if (typeof name !== "string" || !name.endsWith(".json")) throw new ToolError("file must be the name of a .json file in the audit folder.");
  let full;
  try {
    const root = realpathSync(resolve(dir));
    full = realpathSync(resolve(root, name));
    if (!full.startsWith(root + sep)) throw new ToolError("Only files inside the audit folder can be read.");
  } catch (e) {
    if (e instanceof ToolError) throw e;
    throw new ToolError(`No such file in the audit folder (${resolve(dir)}).`);
  }
  if (statSync(full).size > MAX_FILE) throw new ToolError("The file is larger than 50 MB. Export fewer cases at a time.");
  let data;
  try { data = JSON.parse(readFileSync(full, "utf8")); } catch { throw new ToolError("The file is not valid JSON."); }
  return data && typeof data === "object" && data.data && !data.events ? data.data : data; // the API wraps answers in {data}
}

function verify(dir, args) {
  let exp = readExport(dir, args.file);
  const one = typeof args.case_id === "string" && args.case_id !== "";
  if (one) {
    // A daily fingerprint covers every case at once, so it cannot be checked against one case.
    const events = (Array.isArray(exp?.events) ? exp.events : []).filter((e) => e.issue_id === args.case_id);
    if (!events.length) throw new ToolError("That case is not in this export.");
    exp = { events, fingerprints: [] };
  }
  const r = verifyChain(exp, { published: one ? {} : args.published ?? {} });
  return {
    ok: r.ok, ...r.stats, problem_count: r.problems.length, problems: r.problems.slice(0, 20),
    note: one ? `One case checked; daily fingerprints were not. ${LIMIT_NOTE}` : LIMIT_NOTE,
  };
}

async function fingerprints(base, fetchImpl, limit) {
  let res;
  try { res = await fetchImpl(new URL(`/api/v1/audit/fingerprints?limit=${limit}`, base), { signal: AbortSignal.timeout(15_000) }); }
  catch { throw new ToolError(`Could not reach ${new URL(base).origin}.`); }
  if (!res.ok) throw new ToolError(`The site answered HTTP ${res.status}.`);
  const body = await res.json().catch(() => null);
  if (!Array.isArray(body?.data?.fingerprints)) throw new ToolError("The site did not answer with fingerprints.");
  return body.data;
}

export function statusOf(data, now) {
  const days = data.fingerprints.map((f) => f.day).sort();
  if (!days.length) return { chain_started_at: data.chain_started_at ?? null, days_recorded: 0, note: "No daily fingerprint has been recorded yet." };
  const first = days[0], latest = days[days.length - 1], have = new Set(days), missing = [];
  for (let t = Date.parse(`${first}T00:00:00Z`); t <= Date.parse(`${latest}T00:00:00Z`); t += DAY) {
    const d = new Date(t).toISOString().slice(0, 10);
    if (!have.has(d)) missing.push(d);
  }
  const newest = data.fingerprints.find((f) => f.day === latest);
  // A day's fingerprint is written after the day ends, so "yesterday" is up to date.
  const behind = Math.max(0, Math.floor((now.getTime() - Date.parse(`${latest}T00:00:00Z`)) / DAY) - 1);
  return {
    chain_started_at: data.chain_started_at ?? null, days_recorded: days.length, first_day: first, latest_day: latest,
    latest_fingerprint: newest.fingerprint, days_behind: behind, missing_days: missing.slice(0, 30), missing_day_count: missing.length,
    note: LIMIT_NOTE,
  };
}

const err = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const content = (id, value, isError = false) => ({ jsonrpc: "2.0", id, result: { isError, content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }] } });

/** Returns a function that answers one JSON-RPC message, or null for a notification. */
export function makeHandler({ dir, base, fetchImpl = fetch, now = () => new Date() }) {
  return async function handle(req) {
    if (req?.jsonrpc !== "2.0" || typeof req.method !== "string") return err(req?.id, -32600, "Invalid request");
    if (req.id === undefined) return null;
    switch (req.method) {
      case "initialize":
        return { jsonrpc: "2.0", id: req.id, result: { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: { name: "jonokotha-audit", version: "1" }, instructions: "Read-only checks of Jonokotha's tamper-evident case history. Report a failed check exactly as given; a pass has the limit stated in its note." } };
      case "ping": return { jsonrpc: "2.0", id: req.id, result: {} };
      case "tools/list": return { jsonrpc: "2.0", id: req.id, result: { tools: TOOLS } };
      case "tools/call": {
        const name = req.params?.name, args = req.params?.arguments ?? {};
        const tool = TOOLS.find((t) => t.name === name);
        if (!tool) return err(req.id, -32602, "Unknown tool");
        const unknown = Object.keys(args).filter((k) => !(k in tool.inputSchema.properties));
        if (unknown.length) return content(req.id, `Invalid arguments: ${unknown.join(", ")} not expected.`, true);
        try {
          if (name === "verify_case_chain") return content(req.id, verify(dir, args));
          if (name === "daily_fingerprints") {
            const limit = Math.min(Math.max(Math.trunc(Number(args.limit)) || 14, 1), 90);
            const data = await fingerprints(base, fetchImpl, limit);
            return content(req.id, { chain_started_at: data.chain_started_at, fingerprints: data.fingerprints.map(({ day, case_count, event_count, fingerprint }) => ({ day, case_count, event_count, fingerprint })) });
          }
          return content(req.id, statusOf(await fingerprints(base, fetchImpl, 400), now()));
        } catch (e) {
          return content(req.id, e instanceof ToolError ? e.message : "The tool failed.", true);
        }
      }
      default: return err(req.id, -32601, "Method not found");
    }
  };
}

const digest = (s) => createHash("sha256").update(s).digest();

/** HTTP form of the same server, for a temporary tunnel (docs/aibc/tunnel.md). Every request needs the bearer token. */
export function makeHttpServer(handle, token) {
  if (typeof token !== "string" || token.length < 32) throw new Error("AUDIT_MCP_TOKEN must be at least 32 characters.");
  const expected = digest(`Bearer ${token}`);
  return createServer((req, res) => {
    const send = (status, body) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(body ? JSON.stringify(body) : ""); };
    if (!timingSafeEqual(digest(req.headers.authorization ?? ""), expected)) return send(401, { error: "unauthorized" });
    if (req.method !== "POST" || req.url !== "/mcp") return send(404, { error: "not found" });
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size <= MAX_BODY) chunks.push(c); });
    req.on("end", async () => {
      if (size > MAX_BODY) return send(413, { error: "too large" });
      let message;
      try { message = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return send(400, err(null, -32700, "Parse error")); }
      const answer = await handle(message);
      return answer ? send(200, answer) : send(202);
    });
  });
}
