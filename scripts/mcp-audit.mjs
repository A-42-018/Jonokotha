// node scripts/mcp-audit.mjs                 MCP over stdio (how an assistant on this machine connects)
// node scripts/mcp-audit.mjs --http 8787     the same over HTTP on 127.0.0.1, needs AUDIT_MCP_TOKEN (for a temporary tunnel)
// JONOKOTHA_URL        the site whose public fingerprints are read (default http://localhost:3000)
// JONOKOTHA_AUDIT_DIR  the only folder export files are read from (default ./audit-exports)
// Run it with node, not through npm: npm prints its own lines to stdout, which is the protocol channel.
import { createInterface } from "node:readline";
import { makeHandler, makeHttpServer } from "./lib/mcp-audit.mjs";

const handle = makeHandler({ dir: process.env.JONOKOTHA_AUDIT_DIR ?? "audit-exports", base: process.env.JONOKOTHA_URL ?? "http://localhost:3000" });
const at = process.argv.indexOf("--http");

if (at > -1) {
  const port = Number(process.argv[at + 1]) || 8787;
  let server;
  try { server = makeHttpServer(handle, process.env.AUDIT_MCP_TOKEN); } catch (e) { console.error(e.message); process.exit(2); }
  server.listen(port, "127.0.0.1", () => console.error(`jonokotha-audit listening on http://127.0.0.1:${port}/mcp`));
} else {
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
}
