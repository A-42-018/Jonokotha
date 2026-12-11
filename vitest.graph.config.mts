import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Measures graph routing against today's routing (docs/aibc/graph-rag.md). Not part of `npm test`.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "node", include: ["tests/ai/graph.run.ts"] },
});
