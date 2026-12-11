import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Measures the site helper's context trimming (docs/aibc/token-savings.md). Not part of `npm test`.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "node", include: ["tests/ai/trimming.run.ts"] },
});
