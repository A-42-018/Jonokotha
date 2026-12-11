import { z, type ZodType } from "zod";

/**
 * Optional local model through Ollama (https://ollama.com), for privacy, cost and offline work: the text never leaves the machine.
 * Off unless AI_PROVIDER=ollama and OLLAMA_BASE_URL are set (for example http://127.0.0.1:11434). OLLAMA_MODEL picks the model.
 * It speaks Ollama's native /api/chat with a JSON schema in `format` (structured output), so every agent keeps its Zod contract:
 * `runAgent` validates the result exactly as it does for Claude. Small local models are weaker in Bangla, so measure with
 * `AI_PROVIDER=ollama npm run eval` before relying on one (docs/aibc/local-llm.md).
 *
 * AI_PROVIDER=openai-compatible does the same for LM Studio and llama.cpp's server, which speak the OpenAI chat protocol:
 * LOCAL_AI_BASE_URL (for example http://127.0.0.1:1234/v1) and LOCAL_AI_MODEL. Only an address on this machine is accepted,
 * so that a typing mistake cannot send citizens' text to a company's server.
 */
export interface LocalProvider { baseUrl: string; model: string; api?: "openai" }

const ON_THIS_MACHINE = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/[^\s]*)?$/;

export function localProvider(env: Record<string, string | undefined> = process.env): LocalProvider | null {
  if (env.AI_PROVIDER === "openai-compatible") {
    const url = (env.LOCAL_AI_BASE_URL ?? "").trim().replace(/\/+$/, ""), model = (env.LOCAL_AI_MODEL ?? "").trim();
    return ON_THIS_MACHINE.test(url) && model ? { baseUrl: url, model, api: "openai" } : null;
  }
  if (env.AI_PROVIDER !== "ollama") return null;
  const base = (env.OLLAMA_BASE_URL ?? "").trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s]+$/.test(base)) return null;
  return { baseUrl: base, model: (env.OLLAMA_MODEL ?? "qwen2.5:7b").trim() };
}

export class LocalModelError extends Error {
  constructor(public kind: "timeout" | "http" | "bad_response", message: string) { super(message); }
}

export interface LocalResult { content: unknown; usage: { input: number; output: number } }

/** How the model is named in the run log and on the admin health page. */
export const localName = (p: LocalProvider) => `${p.api === "openai" ? "local" : "ollama"}:${p.model}`;

type Call = { system: string; input: string; schema: ZodType; maxTokens: number; timeoutMs: number };
const messagesOf = (o: Call) => [{ role: "system", content: `${o.system}\nReply with JSON only, matching the given schema.` }, { role: "user", content: o.input }];

/** One structured call through whichever local protocol is configured. */
export const localStructured = (p: LocalProvider, o: Call, doFetch: typeof fetch = fetch): Promise<LocalResult> =>
  (p.api === "openai" ? openaiStructured : ollamaStructured)(p, o, doFetch);

/** Ollama's native protocol. Throws LocalModelError; the caller turns it into a typed outcome. */
export function ollamaStructured(p: LocalProvider, o: Call, doFetch: typeof fetch = fetch): Promise<LocalResult> {
  return post(`${p.baseUrl}/api/chat`, {
    model: p.model, stream: false, format: z.toJSONSchema(o.schema),
    options: { temperature: 0, num_predict: o.maxTokens },
    messages: messagesOf(o),
  }, o.timeoutMs, (j: { message?: { content?: string }; prompt_eval_count?: number; eval_count?: number }) =>
    ({ text: j.message?.content, input: j.prompt_eval_count, output: j.eval_count }), doFetch);
}

/** The OpenAI chat protocol with a JSON schema, as LM Studio and llama.cpp's server offer it. */
export function openaiStructured(p: LocalProvider, o: Call, doFetch: typeof fetch = fetch): Promise<LocalResult> {
  return post(`${p.baseUrl}/chat/completions`, {
    model: p.model, stream: false, temperature: 0, max_tokens: o.maxTokens,
    response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema: z.toJSONSchema(o.schema) } },
    messages: messagesOf(o),
  }, o.timeoutMs, (j: { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } }) =>
    ({ text: j.choices?.[0]?.message?.content, input: j.usage?.prompt_tokens, output: j.usage?.completion_tokens }), doFetch);
}

async function post<J>(url: string, body: object, timeoutMs: number, read: (j: J) => { text?: string; input?: number; output?: number }, doFetch: typeof fetch): Promise<LocalResult> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await doFetch(url, { method: "POST", headers: { "content-type": "application/json" }, signal: ctl.signal, body: JSON.stringify(body) });
    if (!res.ok) throw new LocalModelError("http", `The local model server answered ${res.status}`);
    const r = read((await res.json()) as J);
    let content: unknown;
    try { content = JSON.parse(r.text ?? ""); } catch { throw new LocalModelError("bad_response", "The local model did not return JSON."); }
    return { content, usage: { input: r.input ?? 0, output: r.output ?? 0 } };
  } catch (e) {
    if (e instanceof LocalModelError) throw e;
    if ((e as { name?: string })?.name === "AbortError") throw new LocalModelError("timeout", "The local model timed out.");
    throw new LocalModelError("http", "The local model could not be reached.");
  } finally { clearTimeout(timer); }
}

/** True when some model can answer: a local model or an Anthropic key. */
export const aiAvailable = (env: Record<string, string | undefined> = process.env): boolean => !!localProvider(env) || !!env.ANTHROPIC_API_KEY;
