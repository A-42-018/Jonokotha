import { createHash } from "node:crypto";
import { z, type ZodType } from "zod";
import { anthropic } from "../anthropic";
import { logAiRun, type AiAgent, type AiStatus } from "./log";
import { glossaryText } from "./glossary";
import type { Prompt } from "./prompts";
import { localName, localProvider, LocalModelError, localStructured } from "./ollama";
import { takeAiCall } from "./budget";
import { cleanOutput, DATA_RULE, logSafe, maskOutput, prepareModelInput } from "./sanitize";

/**
 * One way to call the model (masterplan §17): a forced tool call whose input schema comes from the Zod schema, the result
 * validated with the same schema, every call logged (model, prompt version, tokens, latency, cost, outcome), and a
 * typed outcome instead of an exception. Callers use `outcome.ok` and otherwise take their manual path:
 *   timeout | refused | invalid_output | error | no_key
 * Callers redact their own text (src/lib/pii.ts). As a second net every input is also cleaned, redacted, cut and fenced as data here
 * (./sanitize.ts), every call is counted against the hourly and daily budget (./budget.ts), and hidden characters and personal data are
 * removed from the answer (personal data not when a file or photo was sent: reading it is then the job, and the caller checks the answer).
 * The run log gets a hash of the input and, of the answer, only ids, codes, scores and counts, never its text.
 */
export type AiOutcome<T> =
  | { ok: true; data: T; runId: string | null; latencyMs: number }
  | { ok: false; reason: "no_key" | "timeout" | "refused" | "invalid_output" | "error"; runId: string | null };

export interface RunOptions<T> {
  agent: AiAgent;
  prompt: Prompt;
  /** Name and description the model sees for the tool. */
  tool: { name: string; description: string };
  schema: ZodType<T>;
  /** Redacted user content. It is cleaned and fenced here; do not fence it yourself. */
  input: string;
  /**
   * PDF files sent with the input (base64). They cannot be redacted, so pass only a file that is already public and does not list people.
   * A local model gets the text only.
   */
  documents?: { mediaType: "application/pdf"; data: string }[];
  /** Photos sent with the input (base64 JPEG). They cannot be redacted: send one only because the person asked for it to be read. */
  images?: { mediaType: "image/jpeg"; data: string }[];
  /** Use this model instead of ANTHROPIC_MODEL (cheap-model routing, ./cheap-first.ts). A local model ignores it. */
  model?: string;
  /** false when the answer repeats the person's own page word for word: the run is logged with nothing of it. */
  storeOutput?: boolean;
  maxTokens?: number;
  timeoutMs?: number;
  issueId?: string | null;
  actorId?: string | null;
  requestId?: string | null;
  /** The person asked for simple language (user_preferences.simple_language_mode); output is written with short sentences and common words. */
  simpleLanguage?: boolean;
}

/**
 * System prompt as blocks, STABLE content first so the provider can cache the prefix (B5.10): shared rules and the Bangla glossary
 * (same for every call), then the agent's own prompt (same per agent and version), then, last and uncached, the per-person style.
 * Only the first two blocks carry cache_control; changing the style never invalidates them.
 */
export const SHARED_RULES = "You are part of Jonokotha, a civic platform for Bangladeshi citizens and MP offices. Be accurate, neutral and non-partisan. Never invent facts. If you cannot do the task from the given data, say so through the tool's fields instead of guessing. " + DATA_RULE;
export function buildSystem(prompt: Prompt, simpleLanguage = false) {
  const blocks: { type: "text"; text: string; cache_control?: { type: "ephemeral" } }[] = [
    { type: "text", text: `${SHARED_RULES}\n${glossaryText()}`, cache_control: { type: "ephemeral" } },
    { type: "text", text: prompt.system, cache_control: { type: "ephemeral" } },
  ];
  if (simpleLanguage) blocks.push({ type: "text", text: "STYLE: write for a reader with limited reading practice: short sentences, everyday words, no jargon, one idea per sentence." });
  return blocks;
}

export const defaultModel = () => process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";

/** Cost is only reported when the operator sets prices; we never guess a price. USD per million tokens. */
export function costUsd(usage: { input: number; output: number } | null): number | null {
  const pin = Number(process.env.AI_PRICE_IN_PER_MTOK), pout = Number(process.env.AI_PRICE_OUT_PER_MTOK);
  if (!usage || !Number.isFinite(pin) || !Number.isFinite(pout) || !process.env.AI_PRICE_IN_PER_MTOK || !process.env.AI_PRICE_OUT_PER_MTOK) return null;
  return Math.round(((usage.input * pin + usage.output * pout) / 1_000_000) * 1e6) / 1e6;
}

export const hashInput = (s: string) => createHash("sha256").update(s).digest("hex");

export async function runAgent<T>(o: RunOptions<T>): Promise<AiOutcome<T>> {
  const local = localProvider();   // AI_PROVIDER=ollama or openai-compatible: a local model instead of Claude (src/lib/ai/ollama.ts)
  const model = local ? localName(local) : o.model ?? defaultModel();
  const sent = prepareModelInput(o.input);
  const base = { agent: o.agent, model, promptId: o.prompt.id, promptVersion: o.prompt.version, inputHash: hashInput(sent.text), issueId: o.issueId ?? null, actorId: o.actorId ?? null, requestId: o.requestId ?? null };
  const finish = async (status: AiStatus, extra: { output?: unknown; usage?: { input: number; output: number } | null; errorClass?: string; latencyMs: number }) => {
    const runId = await logAiRun({ ...base, status, output: extra.output === undefined || extra.output === null ? null : logSafe(extra.output), latencyMs: extra.latencyMs, usage: extra.usage ?? null, costUsd: costUsd(extra.usage ?? null), errorClass: extra.errorClass ?? null });
    return runId;
  };

  if (!local && !process.env.ANTHROPIC_API_KEY) return { ok: false, reason: "no_key", runId: null }; // manual path, nothing to log

  // Over the hourly ceiling: nothing is sent and the caller takes its manual path, as for any other provider failure.
  const budget = await takeAiCall(o.actorId);
  if (budget !== "ok") return { ok: false, reason: "error", runId: await finish("error", { latencyMs: 0, errorClass: `budget_${budget}` }) };
  // Flagged text is still answered: blocking would silence real complaints. The flag is logged without the text.
  if (sent.flags.length) console.warn(JSON.stringify({ ts: new Date().toISOString(), warn: "ai_input_flagged", agent: o.agent, flags: sent.flags, request_id: o.requestId ?? null }));

  // The answer as the schema will see it. A local model gets no files, so its answer is always scanned.
  const checked = (answer: unknown) => {
    const cleaned = cleanOutput(answer);
    if (!local && (o.documents?.length || o.images?.length)) return cleaned;
    const masked = maskOutput(cleaned);
    if (masked.found.length) console.warn(JSON.stringify({ ts: new Date().toISOString(), warn: "ai_output_personal_data", agent: o.agent, kinds: masked.found, request_id: o.requestId ?? null }));
    return masked.value;
  };

  const started = Date.now();
  let usage: { input: number; output: number } | null = null;
  if (local) {
    try {
      const r = await localStructured(local, { system: buildSystem(o.prompt, o.simpleLanguage).map((b) => b.text).join("\n"), input: sent.fenced, schema: o.schema, maxTokens: o.maxTokens ?? 600, timeoutMs: o.timeoutMs ?? 60_000 });
      const latencyMs = Date.now() - started;
      usage = r.usage;
      const parsed = o.schema.safeParse(checked(r.content));
      if (!parsed.success) return { ok: false, reason: "invalid_output", runId: await finish("invalid_output", { usage, latencyMs, errorClass: "schema" }) };
      return { ok: true, data: parsed.data, latencyMs, runId: await finish("ok", { output: parsed.data, usage, latencyMs }) };
    } catch (e) {
      const latencyMs = Date.now() - started;
      const timedOut = e instanceof LocalModelError && e.kind === "timeout";
      const invalid = e instanceof LocalModelError && e.kind === "bad_response";
      return { ok: false, reason: invalid ? "invalid_output" : timedOut ? "timeout" : "error", runId: await finish(invalid ? "invalid_output" : timedOut ? "timeout" : "error", { usage, latencyMs, errorClass: e instanceof LocalModelError ? e.kind : "Error" }) };
    }
  }
  try {
    const res = await anthropic().messages.create({
      model,
      max_tokens: o.maxTokens ?? 600,
      system: buildSystem(o.prompt, o.simpleLanguage),
      tools: [{ name: o.tool.name, description: o.tool.description, input_schema: z.toJSONSchema(o.schema) as { type: "object" } }],
      tool_choice: { type: "tool", name: o.tool.name },
      messages: [{ role: "user", content: o.documents?.length || o.images?.length
        ? [
            ...(o.documents ?? []).map((d) => ({ type: "document" as const, source: { type: "base64" as const, media_type: d.mediaType, data: d.data } })),
            ...(o.images ?? []).map((d) => ({ type: "image" as const, source: { type: "base64" as const, media_type: d.mediaType, data: d.data } })),
            { type: "text" as const, text: sent.fenced },
          ]
        : sent.fenced }],
    }, { timeout: o.timeoutMs ?? 20_000 });
    const latencyMs = Date.now() - started;
    usage = { input: res.usage?.input_tokens ?? 0, output: res.usage?.output_tokens ?? 0 };

    if ((res.stop_reason as string) === "refusal") return { ok: false, reason: "refused", runId: await finish("refused", { usage, latencyMs }) };
    const block = res.content.find((b) => b.type === "tool_use" && b.name === o.tool.name);
    const parsed = block && block.type === "tool_use" ? o.schema.safeParse(checked(block.input)) : null;
    if (!parsed?.success) return { ok: false, reason: "invalid_output", runId: await finish("invalid_output", { usage, latencyMs, errorClass: block ? "schema" : "no_tool_call" }) };
    return { ok: true, data: parsed.data, latencyMs, runId: await finish("ok", { output: o.storeOutput === false ? null : parsed.data, usage, latencyMs }) };
  } catch (e) {
    const latencyMs = Date.now() - started;
    const name = (e as { name?: string })?.name ?? "Error";
    const timedOut = /timeout|abort/i.test(name) || /timed? ?out/i.test(String((e as Error)?.message ?? ""));
    return { ok: false, reason: timedOut ? "timeout" : "error", runId: await finish(timedOut ? "timeout" : "error", { usage, latencyMs, errorClass: name }) };
  }
}
