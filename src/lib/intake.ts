import { z } from "zod";
import { runCheapFirst } from "./ai/cheap-first";
import { runAgent } from "./ai/run";
import { INTAKE_V1, SUMMARY_V1 } from "./ai/prompts";
import { CATEGORIES, IntakeDraft, type Category } from "./types";
import { redactPii, type PiiKind } from "./pii";
import terms from "./category-terms.json";

/** The words that point to each category. Shared with the graph tools (scripts/lib/graph.mjs). */
const KEYWORDS: Record<Category, string[]> = terms;

export function heuristicDraft(text: string): IntakeDraft {
  const t = text.trim();
  const lower = t.toLowerCase();
  let category: Category = "other";
  let best = Infinity;
  for (const c of CATEGORIES) {
    for (const k of KEYWORDS[c]) {
      const i = lower.indexOf(k.toLowerCase());
      if (i >= 0 && i < best) { best = i; category = c; }
    }
  }
  const first = t.split(/[।.\n]/)[0].slice(0, 80) || t.slice(0, 80);
  return { title: first, category, description: t, area: "" };
}

export interface AiContext { actorId?: string | null; requestId?: string | null; /** the person's simple_language_mode (B5.11): agents write short sentences and common words */ simpleLanguage?: boolean }

export async function draftFromText(input: string, ctx: AiContext = {}): Promise<{ draft: IntakeDraft; source: "ai" | "fallback"; pii: PiiKind[] }> {
  // Personal data never reaches the model: redact first, and tell the UI what was removed.
  const { text, found: pii } = redactPii(input);
  const out = await runCheapFirst({
    agent: "intake", prompt: INTAKE_V1, schema: IntakeDraft, input: text.slice(0, 3000), maxTokens: 600, ...ctx,
    tool: { name: "submit_draft", description: "Return the drafted civic report: title, category, description and the place the citizen named (or empty)." },
  }, heuristicDraft(text).category);
  // Timeout, refusal, malformed output or no key: the manual (keyword) path, never an error for the citizen.
  return out.ok ? { draft: out.data, source: "ai", pii } : { draft: heuristicDraft(text), source: "fallback", pii };
}

const Summary = z.object({ summary: z.string().trim().min(1).max(300) });

export async function summarize(d: IntakeDraft, ctx: AiContext = {}): Promise<string> {
  const out = await runAgent({
    agent: "intake", prompt: SUMMARY_V1, schema: Summary, input: redactPii(`${d.title}\n${d.description}\n${d.area}`).text, maxTokens: 200, ...ctx,
    tool: { name: "submit_summary", description: "Return a one-sentence summary of the report." },
  });
  return out.ok ? out.data.summary : "";
}
