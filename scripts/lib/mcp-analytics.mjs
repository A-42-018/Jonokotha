// WP D: the fourth MCP server, "jonokotha-analytics". Read-only questions about the warehouse of public counts.
import { readMeta, readTable } from "./warehouse.mjs";

const args = {
  area: { type: "string", description: "Constituency key such as bd-017, or \"all\" (default)" },
  sample: { type: "boolean", description: "true to read the invented sample reports instead of real ones (default false)" },
};
const tool = (name, description, properties) => ({ name, description, inputSchema: { type: "object", additionalProperties: false, properties }, annotations: { readOnlyHint: true, destructiveHint: false } });

const HIDDEN = 'null in "reported" means fewer than 5. null in "solved" means not shown: it may be small or large.';

export const TOOLS = [
  tool("warehouse_info", "When the warehouse was built and from how many public reports.", {}),
  tool("monthly_trend", `Reports per month and how many are solved. ${HIDDEN}`, args),
  tool("category_totals", `Reports per category over all time and how many are solved. ${HIDDEN}`, args),
];

const err = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const content = (id, value, isError = false) => ({ jsonrpc: "2.0", id, result: { isError, content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }] } });

export function makeAnalyticsHandler(dir) {
  return async function handle(req) {
    if (req?.jsonrpc !== "2.0" || typeof req.method !== "string") return err(req?.id, -32600, "Invalid request");
    if (req.id === undefined) return null;
    if (req.method === "initialize") return { jsonrpc: "2.0", id: req.id, result: { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "jonokotha-analytics", version: "1" }, instructions: `Counts of public reports. ${HIDDEN} Never read a null as zero. Sample figures are invented and must be called sample.` } };
    if (req.method === "ping") return { jsonrpc: "2.0", id: req.id, result: {} };
    if (req.method === "tools/list") return { jsonrpc: "2.0", id: req.id, result: { tools: TOOLS } };
    if (req.method !== "tools/call") return err(req.id, -32601, "Method not found");
    const name = req.params?.name, given = req.params?.arguments ?? {};
    const found = TOOLS.find((t) => t.name === name);
    if (!found) return err(req.id, -32602, "Unknown tool");
    const unknown = Object.keys(given).filter((k) => !(k in found.inputSchema.properties));
    if (unknown.length) return content(req.id, `Invalid arguments: ${unknown.join(", ")} not expected.`, true);
    const area = given.area ?? "all", sample = given.sample === true;
    if (typeof area !== "string" || !/^[a-z0-9-]{1,60}$/.test(area)) return content(req.id, "area must be a constituency key or \"all\".", true);
    try {
      const meta = readMeta(dir);
      if (name === "warehouse_info") return content(req.id, meta);
      const rows = await readTable(dir, name === "monthly_trend" ? "monthly" : "categories", { area, sample });
      return content(req.id, { area, sample, built_at: meta.built_at, rows });
    } catch {
      return content(req.id, "The warehouse could not be read. Build it first: node --env-file=.env scripts/warehouse.mjs", true);
    }
  };
}
