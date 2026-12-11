// node scripts/mcp-analytics.mjs      MCP over stdio: questions about the warehouse built by scripts/warehouse.mjs.
// WAREHOUSE_DIR  where the Parquet files are (default ./warehouse). Read-only; no network, no key.
// Run it with node, not through npm: npm prints its own lines to stdout, which is the protocol channel.
import { createInterface } from "node:readline";
import { makeAnalyticsHandler } from "./lib/mcp-analytics.mjs";

const handle = makeAnalyticsHandler(process.env.WAREHOUSE_DIR ?? "warehouse");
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
