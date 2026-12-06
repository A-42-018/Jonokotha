import { z } from "zod";
import { fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { checkRef } from "./ideas-questions";

/** "I also ask this" (WP 3, migration 0131). Public counts only; who joined is never returned. A count under 5 is null, never zero. */
const KEY = z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/, "invalid");

export const setQuestionSupport = async (c: Ctx, on: boolean): Promise<Result> =>
  ({ data: await rpc(c.sb, "set_question_support", { p_ref: checkRef(c.params.ref), p_on: on }) });

export async function listQuestionSupports(c: Ctx): Promise<Result> {
  const q = parse(z.object({ constituency: KEY }), Object.fromEntries(c.url.searchParams));
  const { data, error } = await c.sb.from("public_question_supports").select("question_ref,support_count,has_supporters").eq("constituency_key", q.constituency).limit(500);
  if (error) throw fromDbError(error);
  let mine: string[] = [];
  if (c.user) {
    const r = await c.sb.rpc("my_question_supports", { p_constituency: q.constituency });
    if (r.error) throw fromDbError(r.error);
    mine = Array.isArray(r.data) ? (r.data as string[]) : [];
  }
  const own = new Set(mine);
  return { data: (data ?? []).map((r: { question_ref: string; support_count: number | null; has_supporters: boolean }) => ({ ref: r.question_ref, support_count: r.support_count, has_supporters: r.has_supporters, mine: own.has(r.question_ref) })) };
}
