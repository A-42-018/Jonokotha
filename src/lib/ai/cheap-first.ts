import { localProvider } from "./ollama";
import { runAgent, type AiOutcome, type RunOptions } from "./run";

/**
 * Cheap-model routing for intake (docs/aibc/token-savings.md). Off unless AI_CHEAP_MODEL names a model.
 * The small model drafts first. Its draft is kept when its category matches what the plain word rules found, two
 * methods that work separately; otherwise the usual model is asked. If the usual model then fails, the small
 * model's draft is still better than none. A local model is never routed: nothing is sent outside in that mode.
 */
export async function runCheapFirst<T extends { category: string }>(o: RunOptions<T>, ruleCategory: string): Promise<AiOutcome<T>> {
  const cheap = process.env.AI_CHEAP_MODEL?.trim();
  if (!cheap || localProvider()) return runAgent(o);
  const first = await runAgent({ ...o, model: cheap });
  if (first.ok && first.data.category === ruleCategory) return first;
  const second = await runAgent(o);
  return second.ok || !first.ok ? second : first;
}
