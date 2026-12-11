// node scripts/mcp-graph.mjs      MCP over stdio: who handles which problem, from the graph built by scripts/graph-build.mjs.
// GRAPH_FILE  where the graph is (default ./graph/graph.json). Read-only; no network, no key.
// Run it with node, not through npm: npm prints its own lines to stdout, which is the protocol channel.
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { makeGraphHandler } from "./lib/mcp-graph.mjs";

const file = process.env.GRAPH_FILE ?? "graph/graph.json";
const handle = makeGraphHandler(() => JSON.parse(readFileSync(file, "utf8")));
let queue = Promise.resolve(); // answer in the order asked
createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) return;
  queue = queue.then(async () => {
    let message;
    try { message = JSON.parse(line); } catch { process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })}\n`); return; }
    const answer = await handle(message);
    if (answer) process.stdout.write(`${JSON.stringify(answer)}\n`);
  });
});
