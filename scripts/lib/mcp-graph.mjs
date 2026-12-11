// WP C: the MCP server "jonokotha-graph". Read-only questions about who handles which problem, with the path that
// led to each answer so it can be checked.
import { neighbours, routeText, summary, whoHandles } from "./graph.mjs";

const tool = (name, description, properties, required = []) => ({ name, description, inputSchema: { type: "object", additionalProperties: false, properties, required }, annotations: { readOnlyHint: true, destructiveHint: false } });

export const TOOLS = [
  tool("graph_info", "When the graph was built and how many things and links it holds.", {}),
  tool("who_handles", "Offices that handle a problem category, the main one first, with the source of each.", { category: { type: "string", description: "roads, drainage, water, electricity, waste, flooding, health, education, safety, environment, facilities or other" } }, ["category"]),
  tool("route_context", "For the text of a problem (Bangla or English): the offices the graph links it to, most evidence first, with the words that led there.", { text: { type: "string", description: "The problem, in the person's own words. Do not include names or phone numbers." } }, ["text"]),
  tool("connections", "Everything one step away from one thing in the graph.", { id: { type: "string", description: "For example Category:drainage, Agency:ag-wasa or Area:bd-017" } }, ["id"]),
];

const CAVEAT = "This is a directory, not a decision: the office list was checked for Dhaka and may differ elsewhere. A person at the MP office chooses where a report goes.";

const err = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const content = (id, value, isError = false) => ({ jsonrpc: "2.0", id, result: { isError, content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }] } });

/** load() returns { built_at, nodes, edges }. */
export function makeGraphHandler(load) {
  return async function handle(req) {
    if (req?.jsonrpc !== "2.0" || typeof req.method !== "string") return err(req?.id, -32600, "Invalid request");
    if (req.id === undefined) return null;
    if (req.method === "initialize") return { jsonrpc: "2.0", id: req.id, result: { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "jonokotha-graph", version: "1" }, instructions: CAVEAT } };
    if (req.method === "ping") return { jsonrpc: "2.0", id: req.id, result: {} };
    if (req.method === "tools/list") return { jsonrpc: "2.0", id: req.id, result: { tools: TOOLS } };
    if (req.method !== "tools/call") return err(req.id, -32601, "Method not found");
    const name = req.params?.name, given = req.params?.arguments ?? {};
    const found = TOOLS.find((t) => t.name === name);
    if (!found) return err(req.id, -32602, "Unknown tool");
    const unknown = Object.keys(given).filter((k) => !(k in found.inputSchema.properties));
    const missing = found.inputSchema.required.filter((k) => typeof given[k] !== "string" || !given[k].trim() || given[k].length > 3000);
    if (unknown.length || missing.length) return content(req.id, `Invalid arguments: ${[...unknown.map((k) => `${k} not expected`), ...missing.map((k) => `${k} is needed`)].join(", ")}.`, true);
    let graph;
    try { graph = load(); } catch { return content(req.id, "The graph could not be read. Build it first: node --env-file=.env scripts/graph-build.mjs", true); }
    if (name === "graph_info") return content(req.id, { built_at: graph.built_at, ...summary(graph) });
    if (name === "who_handles") return content(req.id, { category: given.category, offices: whoHandles(graph, given.category), note: CAVEAT });
    if (name === "route_context") return content(req.id, { offices: routeText(graph, given.text).slice(0, 3), note: CAVEAT });
    const links = neighbours(graph, given.id);
    return links ? content(req.id, { id: given.id, links }) : content(req.id, "Nothing in the graph has that id.", true);
  };
}
