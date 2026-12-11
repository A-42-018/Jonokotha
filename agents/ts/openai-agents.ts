// The assistant in the OpenAI Agents SDK, pointed at Claude through the SDK's own AI-SDK adapter.
import { createAnthropic } from "@ai-sdk/anthropic";
import { Agent, run, setTracingDisabled, tool } from "@openai/agents";
import { aisdk } from "@openai/agents-extensions/ai-sdk";
import { z } from "zod";
import { SYSTEM, TOOLS, type Office } from "./office.ts";
import type { Settings } from "./settings.ts";

// The SDK sends traces to OpenAI unless told not to. Office questions must not go there.
setTracingDisabled(true);

export async function ask(question: string, office: Office, s: Settings): Promise<string> {
  const anthropic = createAnthropic({ apiKey: s.apiKey, baseURL: `${s.baseUrl}/v1` });
  // Optional arguments need strict mode off, and then the SDK wants plain JSON Schema rather than Zod.
  const tools = TOOLS.map((t) => {
    const { properties, required } = z.toJSONSchema(t.schema) as { properties: Record<string, never>; required?: string[] };
    return tool({ name: t.name, description: t.description, parameters: { type: "object", properties, required: required ?? [], additionalProperties: true }, strict: false, execute: async (input: unknown) => office.run(t.name, input) });
  });
  const agent = new Agent({ name: "case-assistant", instructions: SYSTEM, model: aisdk(anthropic(s.model)), modelSettings: { maxTokens: s.maxTokens }, tools });
  const result = await run(agent, question, { maxTurns: s.maxSteps });
  return String(result.finalOutput ?? "");
}
