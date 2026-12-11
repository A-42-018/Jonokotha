import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Measures the helper's "who deals with this?" answers with and without the graph. It calls a real model and costs money,
// so it is not part of `npm test`. See docs/aibc/graph-rag.md.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)), "server-only": fileURLToPath(new URL("./tests/helpers/server-only.ts", import.meta.url)) } },
  test: { environment: "node", include: ["tests/ai/graph-helper.run.ts"], testTimeout: 900_000 },
});
