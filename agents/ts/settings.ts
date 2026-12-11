export interface Settings { model: string; apiKey: string; baseUrl: string; maxTokens: number; maxSteps: number }

/** The project's own model settings (the same variables the web app reads, src/lib/anthropic.ts). */
export function settings(env: NodeJS.ProcessEnv = process.env): Settings {
  if (!env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set (npm run compare reads ../../.env).");
  return {
    model: env.AGENT_MODEL || "claude-haiku-5-5",
    apiKey: env.ANTHROPIC_API_KEY,
    baseUrl: (env.AI_BASE_URL || "https://api.anthropic.com").replace(/\/+$/, ""),
    maxTokens: 1200,
    maxSteps: 6,
  };
}
