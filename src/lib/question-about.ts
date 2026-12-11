import { z } from "zod";
import { fromDbError, parse, type Ctx, type Result } from "./api";

/** Public questions that name one project or budget line, with the office's latest public reply (WP 3, migration 0132). */
const Q = z.object({ kind: z.enum(["project", "budget_entry", "event"]), ref: z.string().trim().min(3).max(60), limit: z.coerce.number().int().min(1).max(50).default(20) });

export async function listQuestionsAbout(c: Ctx): Promise<Result> {
  const q = parse(Q, Object.fromEntries(c.url.searchParams));
  const { data, error } = await c.sb.from("public_question_about").select("question_ref,title,status,created_at,is_demo,last_office_reply,last_office_reply_at").eq("about_kind", q.kind).eq("about_ref", q.ref).order("created_at", { ascending: false }).limit(q.limit);
  if (error) throw fromDbError(error);
  return { data: (data ?? []).map(({ is_demo, ...r }: { is_demo: boolean }) => ({ ...r, ...(is_demo ? { is_sample: true } : {}) })) };
}
