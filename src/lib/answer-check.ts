import { z } from "zod";
import { fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { checkRef } from "./ideas-questions";

/** "Did you get a real answer?" (WP 3, migration 0130). The asker's answer is private; the area total is public and hidden until 10 people have answered. */
export const ANSWER_VALUES = ["yes", "no", "not_yet"] as const;
const KEY = z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/, "invalid");

export async function setAnswerCheck(c: Ctx): Promise<Result> {
  const b = parse(z.strictObject({ answer: z.enum(ANSWER_VALUES) }), c.body);
  return { data: await rpc(c.sb, "set_question_answer_check", { p_ref: checkRef(c.params.ref), p_answer: b.answer }) };
}

export async function getMyAnswerCheck(c: Ctx): Promise<Result> {
  const { data, error } = await c.sb.rpc("my_question_answer_check", { p_ref: checkRef(c.params.ref) });
  if (error) throw fromDbError(error);
  return { data: { answer: typeof data === "string" ? data : null } };
}

/** The public area total. `shown: false` means "hidden because fewer than 10 people have answered", never zero. */
export async function getAnswerCheckSummary(c: Ctx): Promise<Result> {
  const q = parse(z.object({ constituency: KEY }), Object.fromEntries(c.url.searchParams));
  const { data, error } = await c.sb.from("public_answer_check_summary").select("shown,replies,yes_count,no_count,not_yet_count,first_at,last_at,is_demo").eq("constituency_key", q.constituency).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) return { data: { shown: false, replies: null, yes_count: null, no_count: null, not_yet_count: null, first_at: null, last_at: null, label: "reported_by_citizens" } };
  const { is_demo, ...rest } = data as typeof data & { is_demo: boolean };
  return { data: { ...rest, label: "reported_by_citizens", ...(is_demo ? { is_sample: true } : {}) } };
}
