// The assistant in Mastra: an Agent with tools; the framework runs the loop.
import { createAnthropic } from "@ai-sdk/anthropic";
import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { SYSTEM, TOOLS, type Office } from "./office.ts";
import type { Settings } from "./settings.ts";

export async function ask(question: string, office: Office, s: Settings): Promise<string> {
  const anthropic = createAnthropic({ apiKey: s.apiKey, baseURL: `${s.baseUrl}/v1` });
  const tools = Object.fromEntries(TOOLS.map((t) => [t.name, createTool({
    id: t.name, description: t.description, inputSchema: t.schema,
    execute: async (input: unknown) => office.run(t.name, input),
  })]));
  const agent = new Agent({ id: "case-assistant", name: "case-assistant", instructions: SYSTEM, model: anthropic(s.model), tools });
  const result = await agent.generate(question, { maxSteps: s.maxSteps, modelSettings: { maxOutputTokens: s.maxTokens } });
  return result.text;
}
